import { NextFunction, Request, Response } from 'express';
import DockerRegistry from 'src/services/docker-registry/DockerRegistry';
import AbstractHttpController from 'src/services/http-server/AbstractController';
import Logger from 'src/services/logger/Logger';

export default class IndexHttpController extends AbstractHttpController {
    protected readonly prefix = '/';

    private readonly dockerRegistry: DockerRegistry;

    constructor(logger: Logger, dockerRegistry: DockerRegistry) {
        super(logger);

        this.dockerRegistry = dockerRegistry;

        this.useRoutes();
    }

    protected useRoutes(): void {
        this.router.get('/', this.indexRoute.bind(this));
        this.router.get('/repository/:repository', this.repositoryRoute.bind(this));
        this.router.post('/repository/:repository/tags/:tag/delete', this.deleteTagRoute.bind(this));
    }

    private async indexRoute(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const repositories = await this.dockerRegistry.getRepositories();

            res.status(200).render('Index', {
                view: 'pages/Home',
                repositories,
            });
        } catch (e) {
            next(e);
        }
    }

    private async repositoryRoute(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { repository } = req.params;
            const repositories = await this.dockerRegistry.getRepositories();

            const tags = await this.dockerRegistry.getTagsForRepository(repository);
            const tagDetails = await this.dockerRegistry.getTagsWithDetailsForRepository(repository);

            const uniqueDigests = new Set(tagDetails.map((t) => t.digest).filter(Boolean));
            const multiArchCount = tagDetails.filter((t) => t.isMultiArch).length;

            res.status(200).render('Index', {
                view: 'pages/Repository',
                repositories,
                repository,
                tags,
                tagDetails,
                stats: {
                    tagCount: tags.length,
                    uniqueDigestCount: uniqueDigests.size,
                    multiArchTagCount: multiArchCount,
                },
            });
        } catch (e) {
            next(e);
        }
    }

    private async deleteTagRoute(req: Request, res: Response, next: NextFunction): Promise<void> {
        try {
            const { repository, tag } = req.params;

            const ok = await this.dockerRegistry.deleteTag(repository, tag);

            if (!ok) {
                return res.redirect(
                    `/repository/${encodeURIComponent(repository)}?deleteTag=failed&tag=${encodeURIComponent(tag)}`
                );
            }

            return res.redirect(
                `/repository/${encodeURIComponent(repository)}?deleteTag=ok&tag=${encodeURIComponent(tag)}`
            );
        } catch (e) {
            next(e);
        }
    }
}
