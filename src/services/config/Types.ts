import { CorsOptions } from 'cors';

type TConfigField =
    | {
          type: 'string';
          required: boolean;
          defaultValue?: string;
      }
    | {
          type: 'number';
          required: boolean;
          defaultValue?: number;
      }
    | {
          type: 'boolean';
          required: boolean;
          defaultValue?: boolean;
      };

type TConfigSchema = {
    [key: string]: TConfigField;
};

type TLoggerConfig = {
    level: string;
    directory: string;
};

type THttpServerConfig = {
    port: number;
    corsOptions: CorsOptions;
};

type TDockerRegistryConfig = {
    url: string;
    basicUsername: string;
    basicPassword: string;
};

export type { TConfigSchema, TLoggerConfig, THttpServerConfig, TDockerRegistryConfig };
