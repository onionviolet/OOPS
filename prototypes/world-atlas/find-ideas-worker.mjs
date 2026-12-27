// Reads the ideas for the search in a thread of its own. There are nearly a hundred thousand, and reading them takes seconds.
import {parentPort} from 'node:worker_threads';
import {buildFindIndex} from './atlas-find.mjs';
import {readIdeas} from './ideas.mjs';

parentPort.postMessage(buildFindIndex({ideas: readIdeas().rows}).rows.filter(row => row.type === 'ideas'));
