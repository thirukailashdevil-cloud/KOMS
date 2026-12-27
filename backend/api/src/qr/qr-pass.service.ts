import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

export interface QrPassPayload {
  sid: string; // student_profiles.id
  did: string; // dojo_id
  nonce: string;
  exp: number; // unix epoch seconds
}

@Injectable()
export class QrPassService {
  private readonly ttlSeconds = 120;

  private getSecret(): string {
    const secret = process.env.QR_PASS_SIGNING_SECRET;
    if (!secret || secret.length < 16) {
      throw new Error('QR_PASS_SIGNING_SECRET must be set (min 16 chars).');
    }
    return secret;
  }

  private sign(encodedPayload: string): string {
    return createHmac('sha256', this.getSecret()).update(encodedPayload).digest('base64url');
  }

  issuePass(studentId: string, dojoId: string, nowEpochSec = Math.floor(Date.now() / 1000)) {
    const payload: QrPassPayload = {
      sid: studentId,
      did: dojoId,
      nonce: randomBytes(16).toString('base64url'),
      exp: nowEpochSec + this.ttlSeconds,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = this.sign(encoded);
    return {
      token: `KOMS1.${encoded}.${signature}`,
      payload,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
    };
  }

  verifyPass(
    token: string,
    scannerDojoId: string,
    nowEpochSec = Math.floor(Date.now() / 1000),
  ): QrPassPayload {
    const parts = token.trim().split('.');
    if (parts.length !== 3 || parts[0] !== 'KOMS1') {
      throw new BadRequestException('Invalid QR pass format.');
    }
    const [, encoded, providedSig] = parts;
    const expectedSig = this.sign(encoded);

    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new BadRequestException('QR pass signature verification failed.');
    }

    let payload: QrPassPayload;
    try {
      payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as QrPassPayload;
    } catch {
      throw new BadRequestException('Corrupt QR pass payload.');
    }

    if (!payload.sid || !payload.did || !payload.nonce || typeof payload.exp !== 'number') {
      throw new BadRequestException('Incomplete QR pass payload.');
    }
    if (payload.exp <= nowEpochSec) {
      throw new BadRequestException('QR pass has expired. Ask the student to refresh their pass.');
    }
    if (payload.did !== scannerDojoId) {
      throw new ForbiddenException('QR pass belongs to a different dojo.');
    }
    return payload;
  }
}
