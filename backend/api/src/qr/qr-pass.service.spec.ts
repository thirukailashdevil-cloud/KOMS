import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { QrPassService } from './qr-pass.service';

describe('QrPassService', () => {
  const service = new QrPassService();

  beforeAll(() => {
    process.env.QR_PASS_SIGNING_SECRET = 'unit-test-only-signing-secret-32chars!';
  });

  it('issues and verifies a valid short-lived token for the matching dojo', () => {
    const now = 1_700_000_000;
    const issued = service.issuePass('student-uuid-1', 'dojo-a', now);
    const verified = service.verifyPass(issued.token, 'dojo-a', now + 30);
    expect(verified.sid).toBe('student-uuid-1');
    expect(verified.did).toBe('dojo-a');
    expect(verified.nonce).toBeTruthy();
  });

  it('rejects a forged token signature', () => {
    const now = 1_700_000_000;
    const issued = service.issuePass('student-uuid-1', 'dojo-a', now);
    const forged = `${issued.token.slice(0, -3)}xxx`;
    expect(() => service.verifyPass(forged, 'dojo-a', now + 10)).toThrow(BadRequestException);
  });

  it('rejects an expired token', () => {
    const now = 1_700_000_000;
    const issued = service.issuePass('student-uuid-1', 'dojo-a', now);
    expect(() => service.verifyPass(issued.token, 'dojo-a', now + 121)).toThrow(BadRequestException);
  });

  it('rejects a token scanned from a different dojo', () => {
    const now = 1_700_000_000;
    const issued = service.issuePass('student-uuid-1', 'dojo-a', now);
    expect(() => service.verifyPass(issued.token, 'dojo-b', now + 10)).toThrow(ForbiddenException);
  });
});
