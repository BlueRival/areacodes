// A user's file that loads areacodes with require. It is type checked, never run.

import { InvalidInputError, lookup, type AreaCode } from 'areacodes';

export async function cityOf(phoneNumber: string): Promise<string> {
  try {
    const record: AreaCode | undefined = await lookup(phoneNumber);
    return record?.city ?? 'not in service';
  } catch (error) {
    if (error instanceof InvalidInputError) {
      return 'not a phone number';
    }
    throw error;
  }
}
