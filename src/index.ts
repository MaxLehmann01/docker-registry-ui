import IndexHttpController from 'src/http-controllers/IndexController';
import Config from 'src/services/config/Config';
import configSchema from 'src/services/config/Schema';
import HttpServer from 'src/services/http-server/HttpServer';
import Logger from 'src/services/logger/Logger';

Config.load(configSchema);

const logger = new Logger(Config.getLoggerConfig());

HttpServer.setConfig(Config.getHttpServerConfig());
const httpServer = HttpServer.getInstance(logger);

httpServer.registerController(new IndexHttpController(logger));
httpServer
    .start()
    .then(() => {
        logger.info('HTTP server started successfully');
    })
    .catch((err) => {
        logger.error('Failed to start HTTP server', { error: err.message });
        process.exit(1);
    });
