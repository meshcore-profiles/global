import morgan from 'morgan';
import maskUrl from './maskUrl.js';

morgan.token('safe-url', req => maskUrl(morgan.url(req)));
morgan.token('safe-referrer', req => maskUrl(morgan.referrer(req)));

export default morgan('[:status :method :response-time ms] :safe-url :user-agent :remote-addr ":safe-referrer"');
