import { STEPS } from './steps';
import { narration, audioUrl } from './narration';
/** Used by `npm run voiceover:export` to list what each step says. */
export default STEPS.map((s, i) => ({ n: i + 1, file: audioUrl(s).replace('/voiceover/', ''), text: narration(s) }));
