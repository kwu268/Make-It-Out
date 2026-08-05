export interface HexViolation {
  file: string;
  line: number;
  matches: string[];
}

export function findHardcodedHex(dir: string): HexViolation[];
