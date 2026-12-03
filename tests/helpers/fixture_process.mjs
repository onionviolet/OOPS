// Native acceptance workers must stop before their disposable source is removed.
import {execFile, spawn} from 'node:child_process';

export function runFixtureWorker(file, args, {signal, timeout, maxBuffer = 1024*1024, ...options} = {}) {
    return new Promise((resolve, reject) => {
        const windows = process.platform === 'win32';
        const child = spawn(file, args, {...options, stdio: ['ignore','pipe','pipe'], windowsHide: true, detached: !windows});
        let failure;
        let terminating = Promise.resolve();
        function stop(code, message) {
            if (failure) return;
            failure = Object.assign(new Error(message), {code});
            if (!child.pid) return;
            if (windows) {
                terminating = new Promise(done => execFile('taskkill', ['/PID', String(child.pid), '/T', '/F'], {windowsHide:true}, done));
            } else {
                try { process.kill(-child.pid, 'SIGKILL'); }
                catch (error) { if (error.code !== 'ESRCH') child.kill('SIGKILL'); }
            }
        }
        function capture(stream, name) {
            const chunks = [];
            let size = 0;
            stream.on('data', chunk => {
                size += chunk.length;
                if (size <= maxBuffer) chunks.push(chunk);
                else stop('ERR_CHILD_PROCESS_STDIO_MAXBUFFER', name + ' exceeded the fixture output limit.');
            });
            return () => Buffer.concat(chunks).toString('utf8');
        }
        const stdout = capture(child.stdout, 'stdout');
        const stderr = capture(child.stderr, 'stderr');
        child.once('error', error => {failure ??= error;});
        const abort = () => stop('ABORT_ERR', 'Fixture worker aborted.');
        const timer = timeout && setTimeout(() => stop('ETIMEDOUT', 'Fixture worker timed out.'), timeout);
        signal?.addEventListener('abort', abort, {once: true});
        if (signal?.aborted) abort();
        child.once('close', async (code, exitSignal) => {
            clearTimeout(timer);
            signal?.removeEventListener('abort', abort);
            await terminating;
            const output = {stdout:stdout(), stderr:stderr()};
            if (code !== 0) failure ??= Object.assign(new Error('Fixture worker failed: ' + (output.stderr || exitSignal || code)), {code, signal:exitSignal});
            if (failure) reject(Object.assign(failure, output));
            else resolve(output);
        });
    });
}
