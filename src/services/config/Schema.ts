import { TConfigSchema } from 'src/services/config/Types';

export default {
    NODE_ENV: {
        type: 'string',
        required: true,
    },
    TZ: {
        type: 'string',
        required: true,
    },
    LOG_LEVEL: {
        type: 'string',
        required: true,
    },
    CORS_WHITELIST: {
        type: 'string',
        required: true,
    },
    DOCKER_REGISTRY_URL: {
        type: 'string',
        required: true,
    },
    DOCKER_REGISTRY_BASIC_USERNAME: {
        type: 'string',
        required: false,
        defaultValue: 'skip',
    },
    DOCKER_REGISTRY_BASIC_PASSWORD: {
        type: 'string',
        required: false,
        defaultValue: 'skip',
    },
} as TConfigSchema;
