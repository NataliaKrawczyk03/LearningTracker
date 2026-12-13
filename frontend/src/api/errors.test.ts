import { describe, expect, it } from 'vitest';
import { ApiError } from './errors';

describe('ApiError.fromBody', () => {
  it("reads FastAPI's 422 list into per-field messages", () => {
    const error = ApiError.fromBody(422, {
      detail: [
        { loc: ['body', 'minutes'], msg: 'Input should be less than or equal to 600' },
        { loc: ['body', 'entry_date'], msg: 'Field required' },
      ],
    });
    expect(error.status).toBe(422);
    expect(error.fieldErrors).toEqual({
      minutes: 'Input should be less than or equal to 600',
      entry_date: 'Field required',
    });
  });

  it('uses a plain detail string as the message (400/404)', () => {
    const error = ApiError.fromBody(404, { detail: 'Goal not found' });
    expect(error.status).toBe(404);
    expect(error.message).toBe('Goal not found');
    expect(error.fieldErrors).toEqual({});
  });

  it('survives an empty or non-JSON body', () => {
    expect(ApiError.fromBody(500, null).message).toBe('Błąd serwera (500)');
  });
});
