const c = require(process.argv[3] + '/clinics.js'); const cases = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
console.log(JSON.stringify(cases.map(x => { try { return !!c.validData(x); } catch (e) { return 'err'; } })));
