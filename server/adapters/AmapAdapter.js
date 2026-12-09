/**
 * AmapAdapter (UML Adapter Pattern — implements INavigationService)
 * Computes Jiulonghu campus walking routes, landmark checkpoints, distance (meters),
 * and estimated travel minutes between Canteens and Dorm Clusters.
 */

const CLUSTER_COORDS = {
  "Taoyuan Cluster": { x: 105, y: 215, gate: "Taoyuan North Archway" },
  "Meiyuan Cluster": { x: 265, y: 220, gate: "Meiyuan Ginkgo Walkway" },
  "Juyuan Cluster": { x: 425, y: 212, gate: "Juyuan South Courtyard" },
};

const ROUTE_LANDMARKS = {
  "Taoyuan->Taoyuan Cluster": [
    "Exit Taoyuan Canteen South Steps",
    "Cross Peach Blossom Courtyard",
    "Arrive at Taoyuan Dorm Cluster Lobby",
  ],
  "Taoyuan->Meiyuan Cluster": [
    "Exit Taoyuan Canteen East Path",
    "Walk past Li Wenzheng Library North Lawn",
    "Continue along Ginkgo Avenue to Meiyuan Dorms",
  ],
  "Taoyuan->Juyuan Cluster": [
    "Exit Taoyuan Canteen East Path",
    "Pass Central Library & Jiulonghu Bridge",
    "Follow Lakefront Walk to Juyuan Dorm Cluster",
  ],
  "Meiyuan->Taoyuan Cluster": [
    "Exit Meiyuan Canteen West Plaza",
    "Walk along Ginkgo Avenue past Library North",
    "Enter Taoyuan Dorm Cluster",
  ],
  "Meiyuan->Meiyuan Cluster": [
    "Exit Meiyuan Canteen South Door",
    "Cross Meiyuan Ginkgo Walkway",
    "Arrive at Meiyuan Dorm Cluster Lobby",
  ],
  "Meiyuan->Juyuan Cluster": [
    "Exit Meiyuan Canteen East Path",
    "Cross Jiulonghu Bridge Eastbound",
    "Arrive at Juyuan Dorm Cluster",
  ],
  "Juyuan->Taoyuan Cluster": [
    "Exit Juyuan Canteen West Gate",
    "Walk via Jiulonghu Lakefront & Library Lawn",
    "Arrive at Taoyuan Dorm Cluster",
  ],
  "Juyuan->Meiyuan Cluster": [
    "Exit Juyuan Canteen West Gate",
    "Cross Jiulonghu Bridge Westbound",
    "Arrive at Meiyuan Dorm Cluster",
  ],
  "Juyuan->Juyuan Cluster": [
    "Exit Juyuan Canteen South Exit",
    "Pass Juyuan Bicycle Pavilion",
    "Arrive at Juyuan Dorm Cluster Lobby",
  ],
};

export const AmapAdapter = {
  estimateTravelMinutes(canteenArea, dormCluster) {
    const start = canteenArea || "Taoyuan";
    const endCluster = dormCluster || "Taoyuan Cluster";
    if (endCluster.startsWith(start)) return 5;
    if (
      (start === "Taoyuan" && endCluster.startsWith("Juyuan")) ||
      (start === "Juyuan" && endCluster.startsWith("Taoyuan"))
    ) {
      return 9;
    }
    return 7;
  },

  getCampusRoute(canteen, location) {
    const canteenArea = canteen?.campus_area || "Taoyuan";
    const dormCluster = location?.dorm_cluster || "Taoyuan Cluster";
    const endPoint = CLUSTER_COORDS[dormCluster] || CLUSTER_COORDS["Taoyuan Cluster"];
    const startX = canteen?.coord_x ?? 115;
    const startY = canteen?.coord_y ?? 95;

    const dx = endPoint.x - startX;
    const dy = endPoint.y - startY;
    const pixelDistance = Math.hypot(dx, dy);
    const distanceMeters = Math.max(220, Math.round(pixelDistance * 3.1));
    const walkMinutes = this.estimateTravelMinutes(canteenArea, dormCluster);
    const key = `${canteenArea}->${dormCluster}`;
    const landmarks = ROUTE_LANDMARKS[key] || [
      `Depart ${canteen?.canteen_name || "Canteen"}`,
      "Follow Jiulonghu Central Pedestrian Path",
      `Arrive at ${dormCluster} Bldg ${location?.building_number || 1}`,
    ];

    return {
      provider: "Amap Campus Navigation (Cached Landmarks)",
      canteenArea,
      dormCluster,
      buildingNumber: location?.building_number,
      roomNumber: location?.room_number,
      distanceMeters,
      walkMinutes,
      summary: `${distanceMeters}m · ~${walkMinutes} min walk · ${landmarks[1]}`,
      landmarks,
      coordinates: {
        from: { x: startX, y: startY, label: canteen?.canteen_name || "Canteen" },
        to: { x: endPoint.x, y: endPoint.y, label: `${dormCluster} #${location?.building_number || ""}` },
      },
    };
  },
};
