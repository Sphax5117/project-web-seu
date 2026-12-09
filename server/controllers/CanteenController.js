import { pool } from "../config/db.js";
import { AmapAdapter } from "../adapters/AmapAdapter.js";

function toFoodImageUrl(key) {
  return `/images/food/${key || "item-101"}.jpg`;
}

export const CanteenController = {
  async listCanteens(_req, res, next) {
    try {
      const [canteens] = await pool.query("SELECT * FROM sys_canteen ORDER BY canteen_name");
      const [stalls] = await pool.query("SELECT * FROM sys_stall ORDER BY CAST(stall_id AS UNSIGNED)");
      const [items] = await pool.query(
        "SELECT item_id, stall_id, name, category, badge, price, is_available FROM sys_menu_item WHERE is_available = TRUE"
      );

      const itemsByStall = new Map();
      for (const item of items) {
        if (!itemsByStall.has(item.stall_id)) itemsByStall.set(item.stall_id, []);
        itemsByStall.get(item.stall_id).push({
          itemId: item.item_id,
          name: item.name,
          category: item.category,
          badge: item.badge,
          price: Number(item.price),
        });
      }

      const canteenMap = new Map(canteens.map((c) => [c.canteen_id, c]));

      const enrichedStalls = stalls.map((s) => {
        const canteen = canteenMap.get(s.canteen_id);
        const walkMin = AmapAdapter.estimateTravelMinutes(canteen?.campus_area, "Taoyuan Cluster");
        const stallItems = itemsByStall.get(s.stall_id) || [];
        return {
          stallId: s.stall_id,
          canteenId: s.canteen_id,
          canteenName: canteen?.canteen_name || "",
          canteenLocation: canteen?.canteen_location || "",
          campusArea: canteen?.campus_area || "",
          stallName: s.stall_name,
          cuisineTag: s.cuisine_tag,
          avgWaitingTime: s.avg_waiting_time,
          estimatedTotalMinutes: s.avg_waiting_time + walkMin,
          rating: Number(s.rating || 4.8),
          monthlyOrders: Number(s.monthly_orders || 220),
          openHours: s.open_hours || "07:00 – 21:00",
          imageUrl: toFoodImageUrl(s.image_key),
          isOpen: Boolean(s.is_open),
          sampleItems: stallItems.slice(0, 3),
          itemCount: stallItems.length,
        };
      });

      return res.json({
        canteens: canteens.map((c) => ({
          canteenId: c.canteen_id,
          canteenName: c.canteen_name,
          canteenLocation: c.canteen_location,
          campusArea: c.campus_area,
        })),
        stalls: enrichedStalls,
      });
    } catch (err) {
      return next(err);
    }
  },

  async getStallMenu(req, res, next) {
    try {
      const { id } = req.params;
      const [stalls] = await pool.query(
        `SELECT s.*, c.canteen_name, c.canteen_location, c.campus_area, c.coord_x, c.coord_y
         FROM sys_stall s
         JOIN sys_canteen c ON s.canteen_id = c.canteen_id
         WHERE s.stall_id = ?`,
        [id]
      );
      if (!stalls.length) {
        return res.status(404).json({ error: "Canteen stall not found." });
      }
      const stall = stalls[0];
      const [items] = await pool.query(
        `SELECT * FROM sys_menu_item
         WHERE stall_id = ?
         ORDER BY FIELD(category, 'Mains', 'Sides', 'Drinks'), price ASC`,
        [id]
      );

      return res.json({
        stall: {
          stallId: stall.stall_id,
          stallName: stall.stall_name,
          cuisineTag: stall.cuisine_tag,
          avgWaitingTime: stall.avg_waiting_time,
          rating: Number(stall.rating || 4.8),
          monthlyOrders: Number(stall.monthly_orders || 220),
          openHours: stall.open_hours || "07:00 – 21:00",
          imageUrl: toFoodImageUrl(stall.image_key),
          isOpen: Boolean(stall.is_open),
          canteenId: stall.canteen_id,
          canteenName: stall.canteen_name,
          canteenLocation: stall.canteen_location,
          campusArea: stall.campus_area,
        },
        items: items.map((item) => ({
          itemId: item.item_id,
          stallId: item.stall_id,
          name: item.name,
          description: item.description,
          category: item.category || "Mains",
          badge: item.badge || null,
          imageUrl: toFoodImageUrl(item.image_key),
          price: Number(item.price),
          isAvailable: Boolean(item.is_available),
        })),
      });
    } catch (err) {
      return next(err);
    }
  },
};
