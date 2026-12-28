/** 邮票上的小画，一共四张：小房子、树、船、月亮。 */
const ART = [
  <g key="house"><path fill="#ffd02b" d="M8 25Q15 13 20 12 26 13 33 25 20 23 8 25Z" /><path d="M11 25Q20 23 30 25V37Q20 39 11 37Z" /><path fill="#fff" d="M17 38V31Q20 27 24 31V38Z" /></g>,
  <g key="tree"><path fill="none" stroke="#8a5a34" strokeWidth="3" strokeLinecap="round" d="M20 40V26" /><path d="M20 7C31 6 34 17 30 23 26 31 12 31 9 23 6 15 11 8 20 7Z" /><path fill="#ffd02b" d="M26 12q4 0 3 4-4 1-3-4Z" /></g>,
  <g key="boat"><path d="M7 29Q20 33 34 28 31 38 20 38 10 38 7 29Z" /><path fill="#ffd02b" d="M20 8Q31 16 30 26 24 28 20 27Z" /><path fill="#fff" d="M18 12Q10 18 10 26 14 28 18 27Z" /></g>,
  <g key="moon"><path fill="#ffd02b" d="M23 9C14 9 8 16 9 24S17 37 25 35C29 34 31 31 32 28 26 30 19 27 18 20 17 15 19 11 23 9Z" /><path d="M29 12q1 4 4 4-3 1-4 4-1-3-4-4 3 0 4-4Z" /></g>,
];

export const StampArt = ({ seed }: { seed: number }) => <svg viewBox="0 0 40 46" fill="currentColor">{ART[seed % ART.length]}</svg>;
