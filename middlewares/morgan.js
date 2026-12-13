import morgan from 'morgan';

export default morgan('[:status :method :response-time ms] :url :user-agent :remote-addr ":referrer"');
