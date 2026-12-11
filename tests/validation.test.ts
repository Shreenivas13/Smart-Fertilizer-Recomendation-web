import { describe, expect, it } from 'vitest';
import { validateSoilForm, validateUploadFile } from '../src/utils/validation';

describe('Client Input & File Upload Validation', () => {
  it('rejects out-of-range soil measurements and missing selections', () => {
    const errors = validateSoilForm({
      farm_id: '',
      crop_id: '',
      nitrogen_kg_ha: '4000',
      phosphorus_kg_ha: '-2',
      potassium_kg_ha: '200',
      soil_ph: '12.0',
      soil_moisture_pct: '120',
      soil_type: 'black_cotton',
      n_method: 'alkaline_kmno4',
      p_method: 'olsen',
      k_method: 'ammonium_acetate',
      season: 'kharif',
      growth_stage: 'basal',
      land_area: '0',
      area_unit: 'acre',
    });

    expect(errors.farm_id).toBeDefined();
    expect(errors.crop_id).toBeDefined();
    expect(errors.nitrogen_kg_ha).toBeDefined();
    expect(errors.phosphorus_kg_ha).toBeDefined();
    expect(errors.soil_ph).toBeDefined();
    expect(errors.soil_moisture_pct).toBeDefined();
    expect(errors.land_area).toBeDefined();
  });

  it('validates allowed lab upload types and 5MB size limit', () => {
    const validPdf = new File([new Uint8Array(1024)], 'soil-report.pdf', {
      type: 'application/pdf',
    });
    expect(validateUploadFile(validPdf)).toBeNull();

    const invalidScript = new File(['alert(1)'], 'malware.html', {
      type: 'text/html',
    });
    expect(validateUploadFile(invalidScript)).toContain('Unsupported file type');

    const oversized = new File([new Uint8Array(6 * 1024 * 1024)], 'big.png', {
      type: 'image/png',
    });
    expect(validateUploadFile(oversized)).toContain('5 MB');
  });
});
