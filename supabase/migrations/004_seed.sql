-- ============================================================================
-- Om Sai Fancy Dress - Migration 004: Sample Seed Data (Safe & Idempotent)
-- ============================================================================
-- Run AFTER 001_schema.sql, 002_rls_and_functions.sql, and 003_realtime_and_storage.sql.
-- Note: Create your Owner login in Supabase Authentication first, then insert
-- their row into public.profiles (see DEPLOYMENT.md).
-- ============================================================================

INSERT INTO public.costumes (
  sku, name, category, size, description, photo_url,
  total_quantity, cleaning_quantity, damaged_quantity, lost_quantity,
  low_stock_threshold, rent_amount, deposit_amount, is_featured, is_active
) VALUES
  (
    'OSFD-MYTH-001', 'Bal Krishna Pitambar Set', 'mythological', 'kids_5_7',
    'Marigold silk dhoti, peacock-blue velvet patka, ornate mukut crown with morpankh, bansuri flute & pearl mala.',
    '/costumes/krishna.svg', 12, 1, 0, 0, 3, 350, 500, true, true
  ),
  (
    'OSFD-MYTH-002', 'Radha Rani Mirror-Work Lehenga', 'mythological', 'kids_5_7',
    'Rani pink & marigold embroidered lehenga choli with sheer zari odhani, matha patti & kundan bangles.',
    '/costumes/radha.svg', 10, 0, 1, 0, 2, 380, 500, true, true
  ),
  (
    'OSFD-FREE-001', 'Rani Lakshmibai Warrior Navvari', 'freedom_fighters', 'kids_8_10',
    'Royal crimson-rani Kashta saree drape with gold zari border, velvet pheta turban, toy talwar & brass shield.',
    '/costumes/lakshmibai.svg', 8, 0, 0, 0, 2, 420, 600, true, true
  ),
  (
    'OSFD-FREE-002', 'Shaheed Bhagat Singh Khadi Ensemble', 'freedom_fighters', 'kids_8_10',
    'Crisp ivory shirt & trousers with vintage woollen waistcoat, signature felt trilby hat & theatrical moustache.',
    '/costumes/bhagatsingh.svg', 9, 0, 0, 1, 2, 300, 400, true, true
  ),
  (
    'OSFD-FOLK-001', 'Kathiyawadi Garba Chaniya Choli', 'folk_dance', 'kids_11_13',
    'Wide-flare peacock & rani pink mirror-work chaniya choli with kodi shell trim, dandiya sticks & oxidised payal.',
    '/costumes/garba.svg', 15, 2, 0, 0, 3, 450, 600, true, true
  ),
  (
    'OSFD-FOLK-002', 'Classical Bharatanatyam Silk Costume', 'folk_dance', 'S',
    'Temple-border peacock blue & marigold stitched fan costume with waist oddiyanam & ghungroo pair.',
    '/costumes/bharatanatyam.svg', 6, 0, 1, 0, 2, 550, 800, true, true
  ),
  (
    'OSFD-ANIM-001', 'Royal Bengal Tiger Plush Jumpsuit', 'animals', 'kids_2_4',
    'Soft breathable fleece jumpsuit with sculpted hood, cushioned paws & stitched striped tail for nursery skits.',
    '/costumes/tiger.svg', 5, 1, 0, 0, 2, 280, 400, true, true
  ),
  (
    'OSFD-PROF-001', 'ISRO Space Explorer Astronaut Suit', 'professions', 'kids_8_10',
    'Ivory flight jumpsuit with metallic gold mission patches, utility harness & tinted visor helmet.',
    '/costumes/astronaut.svg', 4, 0, 0, 0, 2, 400, 600, true, true
  ),
  (
    'OSFD-HIST-001', 'Chhatrapati Shivaji Maharaj Royal Attire', 'historical', 'kids_11_13',
    'Ivory & marigold brocade angarkha with velvet jiretop headgear, pearl kantha & ceremonial sword prop.',
    '/costumes/maharaja.svg', 3, 0, 0, 0, 2, 500, 750, false, true
  ),
  (
    'OSFD-MYTH-003', 'Lord Hanuman Veer Set', 'mythological', 'M',
    'Saffron silk dhoti, padded chest armor, golden mukut, plush tail & lightweight stage gada.',
    '/costumes/hanuman.svg', 2, 0, 0, 0, 2, 450, 600, false, true
  )
ON CONFLICT (sku) DO NOTHING;

-- Sample Orders spanning Packed, Delivered, Overdue, Booked, and Closed
DO $$
DECLARE
  v_krishna uuid;
  v_radha uuid;
  v_lakshmi uuid;
  v_garba uuid;
  v_astro uuid;
  v_tiger uuid;
  v_o1 uuid;
  v_o2 uuid;
  v_o3 uuid;
  v_o4 uuid;
  v_o5 uuid;
  v_tok text;
BEGIN
  -- Skip if sample orders already exist
  IF EXISTS (SELECT 1 FROM public.orders WHERE order_number = 'OSFD-SEED-0001') THEN
    RETURN;
  END IF;

  SELECT id INTO v_krishna FROM public.costumes WHERE sku = 'OSFD-MYTH-001';
  SELECT id INTO v_radha   FROM public.costumes WHERE sku = 'OSFD-MYTH-002';
  SELECT id INTO v_lakshmi FROM public.costumes WHERE sku = 'OSFD-FREE-001';
  SELECT id INTO v_garba   FROM public.costumes WHERE sku = 'OSFD-FOLK-001';
  SELECT id INTO v_astro   FROM public.costumes WHERE sku = 'OSFD-PROF-001';
  SELECT id INTO v_tiger   FROM public.costumes WHERE sku = 'OSFD-ANIM-001';

  -- Order 1: School Packed (Pickup Today)
  INSERT INTO public.orders (
    order_number, customer_type, customer_name, organization_name, customer_phone,
    customer_address, student_names, internal_notes, event_name,
    event_date, pickup_date, return_date, fulfillment_method, status,
    subtotal_rent, discount_amount, total_rent, deposit_required, advance_paid, deposit_paid,
    packed_at
  ) VALUES (
    'OSFD-SEED-0001', 'school', 'Mrs. Sunita Deshmukh', 'Vidya Mandir Public School', '+91 98221 11402',
    'Plot 22, Baner Road, Pune 411045', 'Aarav, Diya, Kabir, Ananya, Vivaan',
    'Pack spare safety pins and peacock feathers.', 'Annual Cultural Day',
    CURRENT_DATE + 1, CURRENT_DATE, CURRENT_DATE + 2, 'pickup', 'packed',
    1810, 110, 1700, 2500, 1000, 2500, now()
  ) RETURNING id INTO v_o1;

  INSERT INTO public.order_items (order_id, costume_id, costume_name_snapshot, category_snapshot, size_snapshot, quantity, unit_rent, unit_deposit)
  VALUES
    (v_o1, v_krishna, 'Bal Krishna Pitambar Set', 'mythological', 'kids_5_7', 3, 350, 500),
    (v_o1, v_radha, 'Radha Rani Mirror-Work Lehenga', 'mythological', 'kids_5_7', 2, 380, 500);

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note)
  VALUES (v_o1, NULL, 'booked', 'Booked'), (v_o1, 'booked', 'packed', 'Steamed and packed');

  v_tok := public.generate_tracking_token();
  INSERT INTO public.tracking_links (order_id, token, token_hash) VALUES (v_o1, v_tok, public.hash_token(v_tok));

  -- Order 2: Individual Delivered (Return Today)
  INSERT INTO public.orders (
    order_number, customer_type, customer_name, customer_phone, customer_address,
    event_name, event_date, pickup_date, return_date, fulfillment_method, status,
    subtotal_rent, total_rent, deposit_required, advance_paid, deposit_paid,
    packed_at, delivered_at
  ) VALUES (
    'OSFD-SEED-0002', 'individual', 'Priya Joshi', '+91 98501 77820', 'Kothrud, Pune',
    'Independence Day Fancy Dress', CURRENT_DATE, CURRENT_DATE - 1, CURRENT_DATE, 'delivery', 'delivered',
    420, 420, 600, 420, 600, now() - interval '2 days', now() - interval '1 day'
  ) RETURNING id INTO v_o2;

  INSERT INTO public.order_items (order_id, costume_id, costume_name_snapshot, category_snapshot, size_snapshot, quantity, unit_rent, unit_deposit)
  VALUES (v_o2, v_lakshmi, 'Rani Lakshmibai Warrior Navvari', 'freedom_fighters', 'kids_8_10', 1, 420, 600);

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note)
  VALUES (v_o2, NULL, 'booked', 'Booked'), (v_o2, 'booked', 'packed', 'Packed'), (v_o2, 'packed', 'delivered', 'Delivered');

  v_tok := public.generate_tracking_token();
  INSERT INTO public.tracking_links (order_id, token, token_hash) VALUES (v_o2, v_tok, public.hash_token(v_tok));

  -- Order 3: School Overdue Return
  INSERT INTO public.orders (
    order_number, customer_type, customer_name, organization_name, customer_phone,
    customer_address, internal_notes, event_name,
    event_date, pickup_date, return_date, fulfillment_method, status,
    subtotal_rent, discount_amount, total_rent, deposit_required, advance_paid, deposit_paid, additional_rent_paid,
    packed_at, delivered_at
  ) VALUES (
    'OSFD-SEED-0003', 'school', 'Mr. Vivek Patil', 'St. Mira High School', '+91 97654 22190',
    'MG Road, Camp, Pune', 'Called coordinator regarding overdue drop-off.', 'Inter-School Folk Competition',
    CURRENT_DATE - 3, CURRENT_DATE - 4, CURRENT_DATE - 2, 'pickup', 'delivered',
    3600, 200, 3400, 4800, 2000, 4800, 1400, now() - interval '5 days', now() - interval '4 days'
  ) RETURNING id INTO v_o3;

  INSERT INTO public.order_items (order_id, costume_id, costume_name_snapshot, category_snapshot, size_snapshot, quantity, unit_rent, unit_deposit)
  VALUES (v_o3, v_garba, 'Kathiyawadi Garba Chaniya Choli', 'folk_dance', 'kids_11_13', 8, 450, 600);

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note)
  VALUES (v_o3, NULL, 'booked', 'Booked'), (v_o3, 'booked', 'packed', 'Packed'), (v_o3, 'packed', 'delivered', 'Picked up');

  v_tok := public.generate_tracking_token();
  INSERT INTO public.tracking_links (order_id, token, token_hash) VALUES (v_o3, v_tok, public.hash_token(v_tok));

  -- Order 4: Upcoming Booked (Unopened tracking link)
  INSERT INTO public.orders (
    order_number, customer_type, customer_name, customer_phone, customer_address,
    event_name, event_date, pickup_date, return_date, fulfillment_method, status,
    subtotal_rent, total_rent, deposit_required, advance_paid, deposit_paid
  ) VALUES (
    'OSFD-SEED-0004', 'individual', 'Amitabh Kulkarni', '+91 99220 33411', 'Prabhat Road, Pune',
    'Science Week Parade', CURRENT_DATE + 3, CURRENT_DATE + 2, CURRENT_DATE + 4, 'pickup', 'booked',
    400, 400, 600, 200, 0
  ) RETURNING id INTO v_o4;

  INSERT INTO public.order_items (order_id, costume_id, costume_name_snapshot, category_snapshot, size_snapshot, quantity, unit_rent, unit_deposit)
  VALUES (v_o4, v_astro, 'ISRO Space Explorer Astronaut Suit', 'professions', 'kids_8_10', 1, 400, 600);

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note)
  VALUES (v_o4, NULL, 'booked', 'Booked at counter');

  v_tok := public.generate_tracking_token();
  INSERT INTO public.tracking_links (order_id, token, token_hash) VALUES (v_o4, v_tok, public.hash_token(v_tok));

  -- Order 5: Closed Order (Tracking link expires 30 days after close)
  INSERT INTO public.orders (
    order_number, customer_type, customer_name, customer_phone, customer_address,
    event_name, event_date, pickup_date, return_date, fulfillment_method, status,
    subtotal_rent, total_rent, deposit_required, advance_paid, deposit_paid, deposit_refunded,
    packed_at, delivered_at, returned_at, cleaned_at, closed_at
  ) VALUES (
    'OSFD-SEED-0005', 'individual', 'Neha Gokhale', '+91 98901 66712', 'Aundh, Pune',
    'Jungle Theme Day', CURRENT_DATE - 6, CURRENT_DATE - 7, CURRENT_DATE - 5, 'pickup', 'closed',
    280, 280, 400, 280, 400, 400,
    now() - interval '7 days', now() - interval '7 days', now() - interval '5 days',
    now() - interval '4 days', now() - interval '4 days'
  ) RETURNING id INTO v_o5;

  INSERT INTO public.order_items (order_id, costume_id, costume_name_snapshot, category_snapshot, size_snapshot, quantity, unit_rent, unit_deposit, returned_quantity)
  VALUES (v_o5, v_tiger, 'Royal Bengal Tiger Plush Jumpsuit', 'animals', 'kids_2_4', 1, 280, 400, 1);

  INSERT INTO public.order_status_history (order_id, from_status, to_status, note)
  VALUES
    (v_o5, NULL, 'booked', 'Booked'),
    (v_o5, 'booked', 'packed', 'Packed'),
    (v_o5, 'packed', 'delivered', 'Picked up'),
    (v_o5, 'delivered', 'returned', 'Returned clean'),
    (v_o5, 'returned', 'cleaned', 'Sanitized'),
    (v_o5, 'cleaned', 'closed', 'Deposit refunded');

  v_tok := public.generate_tracking_token();
  INSERT INTO public.tracking_links (order_id, token, token_hash, expires_at)
  VALUES (v_o5, v_tok, public.hash_token(v_tok), now() + interval '26 days');
END $$;
