const THREE_TO_ONE = {
    ALA: "A", ARG: "R", ASN: "N", ASP: "D", CYS: "C", GLN: "Q", GLU: "E",
    GLY: "G", HIS: "H", ILE: "I", LEU: "L", LYS: "K", MET: "M", PHE: "F",
    PRO: "P", SER: "S", THR: "T", TRP: "W", TYR: "Y", VAL: "V",
  };

function parseSubstitution(hgvsp) {
    const match = /^p\.([A-Z][a-z]{2})(\d+)([A-Z][a-z]{2})$/.exec(hgvsp || '');
    if (!match) return null;
    const ref = THREE_TO_ONE[match[1].toUpperCase()];
    const alt = THREE_TO_ONE[match[3].toUpperCase()];
    if (!ref || !alt || ref === alt) return null;
    // drops synonymous variants or no protein change variants
    return { ref, position: Number(match[2]), alt };
  }
  
module.exports = { THREE_TO_ONE, parseSubstitution };

