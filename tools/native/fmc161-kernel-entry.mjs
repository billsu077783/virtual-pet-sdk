import {runKernelScenario} from './fmc161-kernel-scenario.mjs';
// Local trusted bundle only. Native C host exposes no filesystem/network/DOM API.
globalThis.fmcDiagnosticRun=()=>JSON.stringify(runKernelScenario());

import {createDiagnosticSession} from './fmc161-persistent-session.mjs';
globalThis.fmcCreateDiagnosticSession=createDiagnosticSession;
