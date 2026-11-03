import { Bond, StructureElement, StructureProperties } from 'molstar/lib/mol-model/structure';
import { Color } from 'molstar/lib/mol-util/color';
import { ParamDefinition as PD } from 'molstar/lib/mol-util/param-definition';

// A Mol* colour theme that colours each residue from a lookup array, the way
// PyMOL colours by a value stored in the B-factor column.
export const RESIDUE_COLOR_THEME = 've-residue-colors';

const NO_COLOR = Color(0xaaaaaa);

// colors[label_seq_id] is a Mol* Color (a 0xRRGGBB number) or null.
const params = { colors: PD.Value([], { isHidden: true }) };

function ResidueColorTheme(ctx, props) {
  const { colors } = props;
  const bondEnd = StructureElement.Location.create(ctx.structure?.root);

  const residueColor = (location) =>
    colors[StructureProperties.residue.label_seq_id(location)] ?? NO_COLOR;

  const color = (location) => {
    if (StructureElement.Location.is(location)) return residueColor(location);
    if (Bond.isLocation(location)) {
      bondEnd.unit = location.aUnit;
      bondEnd.element = location.aUnit.elements[location.aIndex];
      return residueColor(bondEnd);
    }
    return NO_COLOR;
  };

  return {
    factory: ResidueColorTheme,
    granularity: 'group',
    preferSmoothing: true,
    color,
    props,
    description: 'Per-residue colours computed from variant effect predictions.',
  };
}

export const ResidueColorThemeProvider = {
  name: RESIDUE_COLOR_THEME,
  label: 'Variant effect',
  category: 'Variant Effect Explorer',
  factory: ResidueColorTheme,
  getParams: () => params,
  defaultValues: PD.getDefaultValues(params),
  isApplicable: () => true,
};
