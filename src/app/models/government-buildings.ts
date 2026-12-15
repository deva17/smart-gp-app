export interface GovernmentBuilding {
  id: string;
  categoryBadge: string;
  buildingName: string;
  settlement?: string;
  photoUrl: string;
  visible: boolean;
}

export interface GovernmentVillage {
  id: string;
  villageName: string;
  settlementLabel?: string;
  visible: boolean;
  buildings: GovernmentBuilding[];
}

export interface GovernmentBuildingsConfig {
  gram_panchayat_id: string;
  subdomain: string;
  visible: boolean;
  title: string;
  subtitle: string;
  villages: GovernmentVillage[];
  updated_at?: string;
}

export interface GovernmentBuildingsLoadResult {
  config: GovernmentBuildingsConfig | null;
  fromCache: boolean;
  message?: string;
}

export interface GovernmentBuildingsSaveResult {
  published: boolean;
  localCached: boolean;
  message?: string;
}
