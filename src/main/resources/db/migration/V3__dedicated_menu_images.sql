-- Keep custom images selected by the café.
UPDATE menu_items
SET image_url = '/images/yuzu-honey-cold-brew.webp'
WHERE slug = 'yuzu-honey-cold-brew' AND image_url = '/images/citrus-cold-brew.webp';

UPDATE menu_items
SET image_url = '/images/avocado-poached-toast.webp'
WHERE slug = 'smashed-avocado-poached-egg-toast' AND image_url = '/images/akuri-sourdough.webp';
