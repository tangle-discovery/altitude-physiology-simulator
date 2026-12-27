import { load, KINDS } from './data.mjs';
const { data, problems } = load();
console.log(KINDS.map(k => `${Object.keys(data[k]).length} ${k}`).join(', '));
if (problems.length) { console.log(`\n${problems.length} thing${problems.length > 1 ? 's' : ''} to fix:`); problems.forEach(p => console.log('  ' + p)); process.exit(1); }
console.log('Every file reads well and every source it names exists.');
