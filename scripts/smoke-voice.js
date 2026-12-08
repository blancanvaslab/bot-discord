import {runIsolatedPlayerTest} from '../src/index.js';
try{await runIsolatedPlayerTest();console.log('ISOLATED_TEST_COMPLETE');}catch(e){console.error('ISOLATED_TEST_FAILED:',e.message);process.exitCode=1;}
