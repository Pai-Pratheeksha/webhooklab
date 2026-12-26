
export interface Endpoint {
  id: string;
  projectId: string;
  name: string;
  url: string;
  eventTypes: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatedEndpoint extends Endpoint {
  signingSecret: string;
}

export interface EndpointStatistics {
  total: number;
  active: number;
  inactive: number;
}

export interface EndpointPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface EndpointListResponse {
  endpoints: Endpoint[];
  statistics: EndpointStatistics;
  pagination: EndpointPagination;
}

export interface EndpointResponse {
  endpoint: Endpoint;
}

export interface CreateEndpointResponse {
  endpoint: CreatedEndpoint;
}

export interface ListEndpointsParams {
  page?: number;
  limit?: number;
}

export interface CreateEndpointInput {
  name: string;
  url: string;
  eventTypes: string[];
  isActive: boolean;
}

export interface UpdateEndpointInput {
  name?: string;
  url?: string;
  eventTypes?: string[];
  isActive?: boolean;
}
