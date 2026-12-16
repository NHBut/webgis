import jwt from 'jsonwebtoken';
import svgCaptcha from 'svg-captcha';
import { v4 as uuid } from 'uuid';
import { env } from '../config/env.js';
import { db, hashPassword } from '../infrastructure/jsonDatabase.js';
import { checkPgReady, pgPool } from '../infrastructure/pgPool.js';
import { isUuid, mapPgUserRole } from '../infrastructure/pgMappers.js';
import type { User } from '../domain/entities.js';

interface CaptchaEntry {
  text: string;
  expiresAt: number;
}

interface PgSystemUserRow {
  Id: string;
  LoginName: string | null;
  Name: string | null;
  Password: string | null;
  PltPwd: string | null;
  Roles: string | null;
  Email: string | null;
  IsLocked: boolean;
  IsActivated: boolean;
}

const captchaStore = new Map<string, CaptchaEntry>();

export interface AuthTokenPayload {
  userId: string;
  username: string;
  fullName: string;
  role: User['role'];
}

export interface AuthUserDto {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: User['role'];
}

export class AuthService {
  createCaptcha(): { captchaId: string; svg: string } {
    const captcha = svgCaptcha.create({
      size: 5,
      noise: 2,
      color: true,
      background: '#f5f7fa',
      width: 130,
      height: 40,
      fontSize: 42,
    });
    const captchaId = uuid();
    captchaStore.set(captchaId, {
      text: captcha.text.toLowerCase(),
      expiresAt: Date.now() + 5 * 60 * 1000,
    });
    return { captchaId, svg: captcha.data };
  }

  verifyCaptcha(captchaId: string, input: string): boolean {
    const entry = captchaStore.get(captchaId);
    if (!entry) return false;
    captchaStore.delete(captchaId);
    if (Date.now() > entry.expiresAt) return false;
    return entry.text === input.trim().toLowerCase();
  }

  private signAuthResponse(user: AuthUserDto) {
    const payload: AuthTokenPayload = {
      userId: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
    };
    const token = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    });
    return { token, user };
  }

  private matchesPgPassword(row: PgSystemUserRow, plainPassword: string): boolean {
    if (row.PltPwd && row.PltPwd === plainPassword) {
      return true;
    }
    if (!row.Password) return false;
    if (row.Password === plainPassword) return true;
    return row.Password.toLowerCase() === hashPassword(plainPassword);
  }

  async login(username: string, password: string, captchaId: string, captchaCode: string) {
    if (!this.verifyCaptcha(captchaId, captchaCode)) {
      throw new Error('Mã xác thực không chính xác hoặc đã hết hạn.');
    }

    const normalizedUsername = username.trim();

    if ((await checkPgReady()) && pgPool) {
      const result = await pgPool.query<PgSystemUserRow>(
        `SELECT "Id", "LoginName", "Name", "Password", "PltPwd", "Roles", "Email", "IsLocked", "IsActivated"
         FROM public."gis_System_User"
         WHERE LOWER("LoginName") = LOWER($1)
         LIMIT 1`,
        [normalizedUsername],
      );
      const pgUser = result.rows[0];
      if (pgUser && !pgUser.IsLocked && pgUser.IsActivated !== false && this.matchesPgPassword(pgUser, password)) {
        return this.signAuthResponse({
          id: pgUser.Id,
          username: pgUser.LoginName ?? normalizedUsername,
          fullName: pgUser.Name ?? pgUser.LoginName ?? normalizedUsername,
          email: pgUser.Email ?? '',
          role: mapPgUserRole(pgUser.Roles),
        });
      }
    }

    const user = db.get().users.find((u) => u.username.toLowerCase() === normalizedUsername.toLowerCase());
    if (!user || user.passwordHash !== hashPassword(password)) {
      throw new Error('Tên đăng nhập hoặc mật khẩu không đúng.');
    }

    return this.signAuthResponse({
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    });
  }

  async getUserById(userId: string): Promise<AuthUserDto | null> {
    if ((await checkPgReady()) && pgPool && isUuid(userId)) {
      const result = await pgPool.query<PgSystemUserRow>(
        `SELECT "Id", "LoginName", "Name", "Roles", "Email"
         FROM public."gis_System_User"
         WHERE "Id" = $1
         LIMIT 1`,
        [userId],
      );
      const pgUser = result.rows[0];
      if (pgUser) {
        return {
          id: pgUser.Id,
          username: pgUser.LoginName ?? '',
          fullName: pgUser.Name ?? pgUser.LoginName ?? '',
          email: pgUser.Email ?? '',
          role: mapPgUserRole(pgUser.Roles),
        };
      }
    }

    const user = db.get().users.find((u) => u.id === userId);
    if (!user) return null;
    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    };
  }

  register(username: string, password: string, fullName: string, email: string) {
    const store = db.get();
    if (store.users.some((u) => u.username.toLowerCase() === username.trim().toLowerCase())) {
      throw new Error('Tên đăng nhập đã tồn tại.');
    }
    const newUser: User = {
      id: uuid(),
      username: username.trim(),
      passwordHash: hashPassword(password),
      fullName: fullName.trim() || username.trim(),
      email: email.trim(),
      role: 'editor',
      createdAt: new Date().toISOString(),
    };
    store.users.push(newUser);
    db.save();
    return {
      id: newUser.id,
      username: newUser.username,
      fullName: newUser.fullName,
      email: newUser.email,
      role: newUser.role,
    };
  }

  changePassword(userId: string, oldPassword: string, newPassword: string) {
    const store = db.get();
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error('Không tìm thấy tài khoản.');
    if (user.passwordHash !== hashPassword(oldPassword)) {
      throw new Error('Mật khẩu hiện tại không đúng.');
    }
    user.passwordHash = hashPassword(newPassword);
    db.save();
    return { success: true };
  }

  verifyToken(token: string): AuthTokenPayload {
    return jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
  }
}

export const authService = new AuthService();
