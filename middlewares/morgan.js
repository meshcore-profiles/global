import morgan from 'morgan';

morgan.token('route', req => typeof req.route?.path === 'string' ? req.route.path : '-');

export default morgan('[:status :method :response-time ms] :route :user-agent :remote-addr ":referrer"');
