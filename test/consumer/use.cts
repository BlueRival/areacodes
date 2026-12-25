// A user's file that loads areacodes with require. It is type checked, never run.

import { InvalidInputError, lookup, type AreaCode } from 'areacodes';

export async function cityOf(phoneNumber: string): Promise<string> {
  try {
    const records: readonly AreaCode[] = await lookup(phoneNumber, {
      country: 'US',
    });
    return records.map(record => record.city ?? 'no city').join();
  } catch (error) {
    if (error instanceof InvalidInputError) {
      return 'not a phone number';
    }
    throw error;
  }
}
