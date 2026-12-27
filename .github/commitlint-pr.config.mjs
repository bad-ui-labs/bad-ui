import config from '../commitlint.config.mjs';

// PR titles become squash subjects, even when they look like tags or merges.
export default { ...config, defaultIgnores: false };
