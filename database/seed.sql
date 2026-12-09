-- ============================================================================
-- SEU Campus Food Delivery Platform — Seed Data (Jiulonghu Campus)
-- Note: {{DEMO_PASSWORD_HASH}} is replaced at runtime by scripts/init-db.js
-- ============================================================================

USE seu_campus_delivery;

-- Users (all demo accounts share password: seu2026)
INSERT INTO sys_campus_user (
  user_id, seu_id, password_hash, real_name, pseudonym, role, is_verified, balance, default_drop_off_pref, runner_rating, is_available
) VALUES
  ('user-buyer-1', '213240101', '{{DEMO_PASSWORD_HASH}}', 'Tom Hausmann', 'PineBuyer_23', 'ORDERING_STUDENT', TRUE, 150.00, 'Lobby Shelf', 5.00, TRUE),
  ('user-runner-1', '213240202', '{{DEMO_PASSWORD_HASH}}', 'Kolia Bouthier', 'GinkgoRunner_07', 'RUNNER', TRUE, 45.00, 'Lobby Shelf', 4.90, TRUE),
  ('user-admin-1', '900000001', '{{DEMO_PASSWORD_HASH}}', 'SEU Platform Admin', 'SEU_Admin_01', 'ADMIN', TRUE, 0.00, 'Lobby Shelf', 5.00, TRUE),
  ('user-buyer-2', '213240104', '{{DEMO_PASSWORD_HASH}}', 'Lin Chen', 'CypressBuyer_12', 'ORDERING_STUDENT', TRUE, 120.00, 'Room Door', 5.00, TRUE),
  ('user-pending-1', '213240303', '{{DEMO_PASSWORD_HASH}}', 'Wei Zhang', 'MapleStudent_88', 'ORDERING_STUDENT', FALSE, 80.00, 'Lobby Shelf', 5.00, TRUE);

-- Canteens on Jiulonghu Campus
INSERT INTO sys_canteen (canteen_id, canteen_name, canteen_location, campus_area, coord_x, coord_y) VALUES
  ('canteen-taoyuan', 'Taoyuan Canteen (桃园食堂)', 'Taoyuan North Wing · 1F/2F', 'Taoyuan', 115, 95),
  ('canteen-meiyuan', 'Meiyuan Canteen (梅园食堂)', 'Meiyuan Central Plaza · 1F', 'Meiyuan', 270, 82),
  ('canteen-juyuan', 'Juyuan Canteen (橘园食堂)', 'Juyuan West Gate · 1F/2F', 'Juyuan', 415, 118);

-- Stalls (IDs '1'..'6' so /restaurants/1 works directly)
INSERT INTO sys_stall (
  stall_id, canteen_id, stall_name, cuisine_tag, avg_waiting_time, rating, monthly_orders, open_hours, image_key, is_open
) VALUES
  ('1', 'canteen-taoyuan', 'Stall #04 · Jinling Crispy Duck', 'Roast & Rice Bowls', 7, 4.92, 480, '10:30 – 20:30', 'item-101', TRUE),
  ('2', 'canteen-taoyuan', 'Stall #09 · Jiangnan Handmade Noodles', 'Noodles & Dumplings', 6, 4.86, 390, '07:00 – 21:00', 'item-201', TRUE),
  ('3', 'canteen-meiyuan', 'Stall #02 · Sichuan Mala Xiangguo', 'Stir-Fry & Spicy', 9, 4.89, 520, '10:30 – 21:30', 'item-301', TRUE),
  ('4', 'canteen-meiyuan', 'Stall #07 · Morning Soy & Baozi Bar', 'Light Meals & Drinks', 4, 4.81, 610, '06:30 – 19:30', 'item-401', TRUE),
  ('5', 'canteen-juyuan', 'Stall #01 · Iron Plate Teppanyaki', 'Bento & Grill', 8, 4.84, 340, '10:30 – 21:00', 'item-501', TRUE),
  ('6', 'canteen-juyuan', 'Stall #06 · Cantonese Claypot Rice', 'Cantonese Rice', 10, 4.94, 430, '11:00 – 21:00', 'item-601', TRUE);

-- Menu Items (6 items per stall across Mains, Sides, Drinks = 36 dishes)
INSERT INTO sys_menu_item (item_id, stall_id, name, description, category, badge, image_key, price, is_available) VALUES
  -- Stall 1: Jinling Crispy Duck
  ('item-101', '1', 'Crispy Duck & Rice (烤鸭饭)', 'Roasted Nanjing duck leg over jasmine rice with pickled greens and plum glaze.', 'Mains', 'Bestseller', 'item-101', 15.00, TRUE),
  ('item-102', '1', 'Braised Pork Belly Rice (红烧肉饭)', 'Slow-braised pork belly with sweet soy caramel glaze and steamed broccoli.', 'Mains', 'Signature', 'item-102', 16.00, TRUE),
  ('item-103', '1', 'Honey Glazed Char Siu Bowl (叉烧饭)', 'Char-roasted Cantonese pork sliced over hot rice with fried egg.', 'Mains', NULL, 'item-103', 15.50, TRUE),
  ('item-104', '1', 'Marinated Tea Egg (茶叶卤蛋)', 'Tea-and-star-anise steeped savory egg.', 'Sides', 'Add-on', 'item-104', 2.50, TRUE),
  ('item-105', '1', 'Blanched Choi Sum Greens (白灼菜心)', 'Crisp seasonal greens with light garlic soy.', 'Sides', 'Light', 'item-105', 4.50, TRUE),
  ('item-106', '1', 'Hot Soy Milk (热豆浆)', 'Freshly ground warm sweet soy milk.', 'Drinks', 'Warm', 'item-106', 3.00, TRUE),

  -- Stall 2: Jiangnan Handmade Noodles
  ('item-201', '2', 'Beef Brisket Noodle Soup (牛腩面)', 'Slow-simmered spiced beef broth with hand-pulled wheat noodles.', 'Mains', 'Bestseller', 'item-201', 14.00, TRUE),
  ('item-202', '2', 'Scallion Oil Noodles (葱油拌面)', 'Fragrant charred scallion oil tossed over springy handmade noodles.', 'Mains', 'Value', 'item-202', 9.00, TRUE),
  ('item-203', '2', 'Braised Spare Rib Noodles (大排面)', 'Crispy soy-marinated pork chop over savory noodle broth.', 'Mains', 'Signature', 'item-203', 13.50, TRUE),
  ('item-204', '2', 'Pan-Fried Dumplings 6pcs (锅贴)', 'Crispy golden-bottom dumplings served with ginger black vinegar.', 'Sides', 'Crispy', 'item-204', 10.00, TRUE),
  ('item-205', '2', 'Chilled Sesame Liangpi Salad (凉皮)', 'Chilled silky rice noodles tossed in chili sesame oil and scallions.', 'Sides', 'Light', 'item-205', 5.50, TRUE),
  ('item-206', '2', 'Iced Osmanthus Plum Juice (酸梅汤)', 'Chilled sweet-tart campus summer classic.', 'Drinks', 'Chilled', 'item-206', 3.50, TRUE),

  -- Stall 3: Sichuan Mala Xiangguo
  ('item-301', '3', 'Mala Xiangguo Stir-Fry Bowl (麻辣香锅)', 'Lotus root, tofu skin, shrimp, and beef tossed in fragrant Sichuan chili oil.', 'Mains', 'Spicy', 'item-301', 18.00, TRUE),
  ('item-302', '3', 'Mild Tomato Beef Pot (番茄肥牛锅)', 'Rich non-spicy tomato broth pot with tender beef and rice noodles.', 'Mains', 'Mild', 'item-302', 17.00, TRUE),
  ('item-303', '3', 'Spicy Chicken & Potato Pot (大盘鸡)', 'Braised chicken thigh, baby potatoes, and bell peppers.', 'Mains', 'Bestseller', 'item-303', 16.50, TRUE),
  ('item-304', '3', 'Sweet & Sour Crispy Pork (糖醋里脊)', 'Crispy golden pork strips glazed in tangy sweet-and-sour sauce.', 'Sides', 'Crispy', 'item-304', 8.50, TRUE),
  ('item-305', '3', 'Cold Smashed Cucumber Salad (拍黄瓜)', 'Garlic vinegar smashed cucumbers to cool the spice.', 'Sides', 'Refreshing', 'item-305', 4.50, TRUE),
  ('item-306', '3', 'Iced Chrysanthemum Herbal Tea (菊花茶)', 'Cooling lightly sweetened chrysanthemum tea.', 'Drinks', 'Chilled', 'item-306', 3.50, TRUE),

  -- Stall 4: Morning Soy & Baozi Bar
  ('item-401', '4', 'Steamed Pork Baozi Combo (鲜肉大包套餐)', 'Fluffy hand-pleated buns fresh from the bamboo steamer.', 'Mains', 'Bestseller', 'item-401', 7.00, TRUE),
  ('item-402', '4', 'Savory Rice Ball (饭团)', 'Warm seasoned rice ball wrapped in crisp nori.', 'Mains', 'Quick', 'item-402', 6.50, TRUE),
  ('item-403', '4', 'Grilled Chicken & Egg Wrap (鸡肉卷饼)', 'Toasted wheat wrap with grilled chicken, egg, and fresh greens.', 'Mains', 'Light', 'item-403', 11.50, TRUE),
  ('item-404', '4', 'Warm Sweet Corn Cup (甜玉米杯)', 'Steamed sweet corn kernels with light butter.', 'Sides', 'Popular', 'item-404', 4.00, TRUE),
  ('item-405', '4', 'Crispy Scallion Pancake (葱油饼)', 'Flaky pan-seared green onion pancake.', 'Sides', NULL, 'item-405', 5.00, TRUE),
  ('item-406', '4', 'Matcha Cream Latte (抹茶拿铁)', 'Whisked Uji matcha topped with creamy milk foam.', 'Drinks', 'Signature', 'item-406', 9.00, TRUE),

  -- Stall 5: Iron Plate Teppanyaki
  ('item-501', '5', 'Teriyaki Chicken Rice Bowl (照烧鸡排饭)', 'Grilled chicken thigh steak over steamed rice with sweet soy glaze.', 'Mains', 'Bestseller', 'item-501', 16.50, TRUE),
  ('item-502', '5', 'Teriyaki Salmon Bento (照烧三文鱼便当)', 'Glazed salmon fillet with fresh greens and sesame dressing.', 'Mains', 'Chef Pick', 'item-502', 22.00, TRUE),
  ('item-503', '5', 'Savory Beef & Onion Bowl (肥牛饭)', 'Simmered sliced beef and sweet onions over warm rice.', 'Mains', NULL, 'item-503', 18.50, TRUE),
  ('item-504', '5', 'Garlic Broccoli Side (蒜蓉西兰花)', 'Stir-fried broccoli florets tossed with roasted garlic.', 'Sides', 'Light', 'item-504', 5.00, TRUE),
  ('item-505', '5', 'Takoyaki Octopus Balls 4pcs (章鱼小丸子)', 'Savory bonito-topped bites with takoyaki glaze.', 'Sides', NULL, 'item-505', 7.50, TRUE),
  ('item-506', '5', 'Iced Lemon Black Tea (冰柠檬红茶)', 'Freshly muddled lemon slices over brisk black tea.', 'Drinks', 'Chilled', 'item-506', 4.00, TRUE),

  -- Stall 6: Cantonese Claypot Rice
  ('item-601', '6', 'Cantonese Sausage & Chicken Claypot (腊味滑鸡煲)', 'Crispy rice crust with Cantonese sausage, chicken, and choy sum.', 'Mains', 'Bestseller', 'item-601', 17.50, TRUE),
  ('item-602', '6', 'Steamed Chicken & Mushroom Rice (香菇滑鸡饭)', 'Tender marinated chicken and shiitake mushrooms over jasmine rice.', 'Mains', 'Signature', 'item-602', 16.00, TRUE),
  ('item-603', '6', 'Black Bean Spare Ribs Rice (豉汁排骨饭)', 'Savory fermented black bean pork ribs and bell peppers over rice.', 'Mains', NULL, 'item-603', 18.00, TRUE),
  ('item-604', '6', 'Roasted BBQ Pork Slice (蜜汁叉烧拼)', 'Honey-glazed char siu side portion.', 'Sides', NULL, 'item-604', 11.00, TRUE),
  ('item-605', '6', 'Poached Lettuce with Oyster Sauce (蚝油生菜)', 'Crisp green lettuce drizzled with savory oyster glaze.', 'Sides', 'Light', 'item-605', 5.00, TRUE),
  ('item-606', '6', 'Winter Melon Herbal Soup (冬瓜汤)', 'Light slow-simmered Cantonese canteen soup bowl.', 'Drinks', 'Warm', 'item-606', 5.00, TRUE);

-- Sample Locations
INSERT INTO sys_campus_location (location_id, campus_area, dorm_cluster, building_number, room_number) VALUES
  ('loc-1', 'Jiulonghu Campus', 'Taoyuan Cluster', 5, 302),
  ('loc-2', 'Jiulonghu Campus', 'Juyuan Cluster', 8, 405);

-- Sample Order #1: Completed historical order by PineBuyer_23 (so /orders/1 works immediately)
INSERT INTO sys_order (
  order_id, student_id, runner_id, stall_id, location_id, status,
  drop_off_preference, delivery_note, sold_out_strategy, estimated_delivery_minutes,
  total_food_cost, delivery_fee, timer_type, timer_expires_at, created_at
) VALUES
  ('1', 'user-buyer-1', 'user-runner-1', '1', 'loc-1', 'COMPLETED',
   'Lobby Shelf', 'Please place on North Shelf Row B.', 'PROMPT_90S', 14, 17.50, 3.00, NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR));

INSERT INTO sys_order_item (order_item_id, order_id, primary_item_id, item_name, quantity, unit_price, is_sold_out) VALUES
  ('oi-1-1', '1', 'item-101', 'Crispy Duck & Rice (烤鸭饭)', 1, 15.00, FALSE),
  ('oi-1-2', '1', 'item-104', 'Marinated Lava Egg (溏心卤蛋)', 1, 2.50, FALSE);

INSERT INTO sys_escrow_transaction (
  transaction_id, order_id, total_held_amount, compensation_amount, escrow_status, held_at, released_at
) VALUES
  ('TX-9041', '1', 20.50, 0.00, 'RELEASED', DATE_SUB(NOW(), INTERVAL 2 HOUR), DATE_SUB(NOW(), INTERVAL 100 MINUTE));

INSERT INTO sys_delivery_proof (proof_id, order_id, payment_receipt_photo_url, drop_off_photo_url, uploaded_at) VALUES
  ('proof-1', '1', '/demo-photos/sample-receipt.svg', '/demo-photos/sample-dropoff.svg', DATE_SUB(NOW(), INTERVAL 105 MINUTE));

INSERT INTO sys_chat_session (session_id, order_id, is_active, created_at) VALUES
  ('chat-1', '1', FALSE, DATE_SUB(NOW(), INTERVAL 115 MINUTE));

INSERT INTO sys_chat_message (message_id, session_id, sender_user_id, sender_pseudonym, sender_role, content, sent_at) VALUES
  ('msg-1-1', 'chat-1', 'user-runner-1', 'GinkgoRunner_07', 'RUNNER', 'Picked up your Crispy Duck & Rice from Taoyuan Stall #04. Heading to Taoyuan Bldg 5 now.', DATE_SUB(NOW(), INTERVAL 110 MINUTE)),
  ('msg-1-2', 'chat-1', 'user-buyer-1', 'PineBuyer_23', 'ORDERING_STUDENT', 'Thanks! Please leave it on the North Lobby Shelf, Row B.', DATE_SUB(NOW(), INTERVAL 108 MINUTE));

-- Sample Order #2: Open PENDING order in pool from CypressBuyer_12 (for runner pool visibility)
INSERT INTO sys_order (
  order_id, student_id, runner_id, stall_id, location_id, status,
  drop_off_preference, delivery_note, sold_out_strategy, estimated_delivery_minutes,
  total_food_cost, delivery_fee, timer_type, timer_expires_at, created_at
) VALUES
  ('2', 'user-buyer-2', NULL, '3', 'loc-2', 'PENDING',
   'Room Door', 'Mild spice please, knock softly.', 'PROMPT_90S', 16, 22.50, 3.00, NULL, NULL, DATE_SUB(NOW(), INTERVAL 4 MINUTE));

INSERT INTO sys_order_item (order_item_id, order_id, primary_item_id, item_name, quantity, unit_price, is_sold_out) VALUES
  ('oi-2-1', '2', 'item-301', 'Mala Xiangguo Beef Bowl (麻辣香锅牛肉)', 1, 18.00, FALSE),
  ('oi-2-2', '2', 'item-305', 'Cold Cucumber Salad (拍黄瓜)', 1, 4.50, FALSE);

INSERT INTO sys_escrow_transaction (
  transaction_id, order_id, total_held_amount, compensation_amount, escrow_status, held_at, released_at
) VALUES
  ('TX-9042', '2', 25.50, 0.00, 'HELD', DATE_SUB(NOW(), INTERVAL 4 MINUTE), NULL);

-- Initial Audit Logs
INSERT INTO sys_audit_log (log_id, entity_type, entity_id, event_action, details, created_at) VALUES
  ('log-1', 'ORDER', '1', 'ORDER_PLACED', 'Escrow TX-9041 held ¥20.50 from 213240101', DATE_SUB(NOW(), INTERVAL 2 HOUR)),
  ('log-2', 'ORDER', '1', 'ORDER_COMPLETED', 'Buyer confirmed receipt. Released ¥20.50 to GinkgoRunner_07', DATE_SUB(NOW(), INTERVAL 100 MINUTE)),
  ('log-3', 'ORDER', '2', 'ORDER_PLACED', 'Escrow TX-9042 held ¥25.50 from 213240104 (Open Pool)', DATE_SUB(NOW(), INTERVAL 4 MINUTE));
