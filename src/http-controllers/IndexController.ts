import { NextFunction, Request, Response } from 'express';
import Config from 'src/services/config/Config';
import AbstractHttpController from 'src/services/http-server/AbstractController';
import Logger from 'src/services/logger/Logger';

export default class IndexHttpController extends AbstractHttpController {
    protected readonly prefix = '/';

    constructor(logger: Logger) {
        super(logger);

        this.useRoutes();
    }

    protected useRoutes(): void {
        this.router.get('/', this.welcomeRoute.bind(this));
    }

    private welcomeRoute(req: Request, res: Response, next: NextFunction): void {
        try {
            res.status(200).json({
                message: 'Welcome to the API',
                data: {
                    NODE_ENV: Config.get<string>('NODE_ENV'),
                    TZ: Config.get<string>('TZ'),
                },
            });
        } catch (e) {
            next(e);
        }
    }
}
