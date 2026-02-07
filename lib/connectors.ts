export type ConnectorConfig = {
  name: string;
  status: 'stub';
  description: string;
};

export const connectors: ConnectorConfig[] = [
  {
    name: 'App Store Reviews API',
    status: 'stub',
    description: 'Offline mode: use upload to ingest app store reviews.'
  },
  {
    name: 'Facebook Graph API',
    status: 'stub',
    description: 'Offline mode: use upload to ingest owned/earned posts.'
  }
];
