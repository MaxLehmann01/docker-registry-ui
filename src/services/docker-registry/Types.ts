export type TPlatform = {
    os: string;
    architecture: string;
    variant?: string;
};

export type TManifestDescriptor = {
    mediaType: string;
    digest: string;
    size: number;
    platform?: TPlatform;
};

export type TImageManifestV2OrOCI = {
    schemaVersion: number;
    mediaType: string;
    config: {
        mediaType: string;
        digest: string;
        size: number;
    };
    layers: {
        mediaType: string;
        digest: string;
        size: number;
    }[];
};

export type TIndexOrManifestList = {
    schemaVersion: number;
    mediaType: string;
    manifests: TManifestDescriptor[];
};

export type TTagDetails = {
    repository: string;
    reference: string;
    digest: string;
    mediaType?: string;
    isMultiArch: boolean;
    platforms?: {
        digest: string;
        mediaType?: string;
        size?: number;
        platform?: TPlatform;
    }[];
    created?: string;
    labels?: Record<string, string>;
    architecture?: string;
    os?: string;
    totalLayerBytes?: number;
    layers?: {
        digest: string;
        size?: number;
        mediaType?: string;
    }[];
};

export type TImageConfig = {
    created?: string;
    architecture?: string;
    os?: string;
    config?: {
        Labels?: Record<string, string>;
    };
};
