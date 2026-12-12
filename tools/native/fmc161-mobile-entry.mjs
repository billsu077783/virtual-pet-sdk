import {createMobileProbeSession} from './fmc161-mobile-session.mjs';
globalThis.fmcCreateDiagnosticSession=createMobileProbeSession;
import {createVerifiedRealSession} from './fmc161-real-session.mjs';
globalThis.fmcCreateVerifiedRealSession=createVerifiedRealSession;
