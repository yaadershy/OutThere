import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/HttpError.js';

const lifetimeSeconds = 30 * 60;
const claims = { issuer: 'outthere', audience: 'outthere-web' };

export function createAuthentication({ secret, secure }) {
  const name = secure ? '__Host-outthere-session' : 'outthere-session';
  const cookie = { httpOnly: true, sameSite: 'lax', secure, path: '/' };

  function readToken(request) {
    const token = request.cookies[name];
    if (typeof token !== 'string') return null;
    try {
      const payload = jwt.verify(token, secret, { ...claims, algorithms: ['HS256'] });
      if (typeof payload.sub !== 'string' || !/^[a-f0-9]{24}$/.test(payload.sub) ||
          typeof payload.jti !== 'string' || !Number.isInteger(payload.exp)) return null;
      return payload;
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) return null;
      throw error;
    }
  }

  async function startSession(request, response, user) {
    const previous = readToken(request);
    if (previous) await Session.deleteOne({ _id: previous.jti, user: previous.sub });

    const jwtid = randomUUID();
    const exp = Math.floor(Date.now() / 1000) + lifetimeSeconds;
    const token = jwt.sign({ exp }, secret, { ...claims, algorithm: 'HS256', subject: user.id, jwtid });
    await Session.create({ _id: jwtid, user: user.id, expiresAt: new Date(exp * 1000) });
    response.cookie(name, token, { ...cookie, maxAge: lifetimeSeconds * 1000 });
  }

  async function endSession(request, response) {
    const payload = readToken(request);
    if (payload) await Session.deleteOne({ _id: payload.jti, user: payload.sub });
    response.clearCookie(name, cookie);
  }

  async function requireAuthentication(request, _response, next) {
    const payload = readToken(request);
    const unauthorized = () => new HttpError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
    if (!payload) throw unauthorized();
    const session = await Session.exists({ _id: payload.jti, user: payload.sub, expiresAt: { $gt: new Date() } });
    if (!session) throw unauthorized();
    const user = await User.findById(payload.sub);
    if (!user) throw unauthorized();
    request.user = user;
    next();
  }

  return { startSession, endSession, requireAuthentication };
}
