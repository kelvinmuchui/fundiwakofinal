const SKILL_ALIASES: Record<string, string[]> = {
  Plumbing: ['plumbing', 'plumber'],
  Electrical: ['electrical', 'electrician'],
  Carpentry: ['carpentry', 'carpenter'],
  Painting: ['painting', 'painter'],
  Masonry: ['masonry', 'mason'],
  Cleaning: ['cleaning', 'cleaner'],
  Roofing: ['roofing', 'roofer'],
  'Welding & Metalwork': ['welding', 'welder', 'metalwork', 'metal worker'],
  'Tiling & Flooring': ['tiling', 'tiler', 'flooring'],
  'Landscaping & Gardening': ['landscaping', 'landscaper', 'gardening', 'gardener'],
  'ICT & Computer Repair': ['ict', 'computer repair', 'computer technician', 'it support'],
  'Barista & Hospitality': ['barista', 'hospitality'],
  'Fashion & Design': ['fashion', 'tailor', 'tailoring', 'fashion design'],
  'Animal Health & Veterinary': ['animal health', 'veterinary', 'veterinarian', 'vet'],
  'Solar Installation': ['solar installation', 'solar installer'],
  'Automotive Mechanics': ['automotive mechanics', 'automotive', 'mechanic'],
  'Beauty & Hair': ['beauty', 'hair', 'barber', 'hairdresser'],
  'Appliance Repair': ['appliance repair', 'appliance technician'],
  'Pest Control': ['pest control', 'exterminator'],
  'HVAC & Refrigeration': ['hvac', 'refrigeration', 'air conditioning'],
};

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getSkillRegex(skill: string): RegExp {
  const normalizedSkill = skill.trim().toLocaleLowerCase();
  const category = Object.entries(SKILL_ALIASES).find(([title, aliases]) =>
    title.toLocaleLowerCase() === normalizedSkill ||
    aliases.some((alias) => alias.toLocaleLowerCase() === normalizedSkill)
  );
  const terms = category ? category[1] : [skill.trim()];
  return new RegExp(`^(?:${terms.map(escapeRegex).join('|')})$`, 'i');
}

export function getLocationRegex(location: string): RegExp {
  const normalizedLocation = location.trim();
  return new RegExp(`^${escapeRegex(normalizedLocation)}(?:,\\s*Kenya| County)?$`, 'i');
}
