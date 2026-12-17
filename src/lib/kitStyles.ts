// Gerado a partir dos modelos do escritório (papel timbrado em public/modelos-docx).
// Formatação de parágrafo (p) e de texto (r, sem negrito) de cada tipo de parágrafo.
export const KIT_STYLES = {
 "procuracao": {
  "title": {
   "p": "<w:pPr><w:spacing w:before=\"240\" w:after=\"400\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"center\"/><w:rPr><w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"16\"/><w:szCs w:val=\"16\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/>"
  },
  "intro": {
   "p": "<w:pPr><w:spacing w:after=\"280\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"both\"/><w:rPr><w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/>"
  },
  "party": {
   "p": "<w:pPr><w:spacing w:after=\"280\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"both\"/><w:rPr><w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"14\"/><w:szCs w:val=\"14\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/>"
  },
  "heading": {
   "p": "<w:pPr><w:spacing w:after=\"120\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"both\"/><w:rPr><w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/>"
  },
  "heading2": {
   "p": "<w:pPr><w:spacing w:before=\"240\" w:after=\"120\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"both\"/><w:rPr><w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/>"
  },
  "body": {
   "p": "<w:pPr><w:spacing w:after=\"200\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"both\"/><w:rPr><w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/>"
  },
  "date": {
   "p": "<w:pPr><w:spacing w:before=\"360\" w:after=\"1200\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"right\"/><w:rPr><w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/>"
  },
  "sign": {
   "p": "<w:pPr><w:spacing w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"center\"/><w:rPr><w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/>"
  },
  "signSub": {
   "p": "<w:pPr><w:spacing w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"center\"/><w:rPr><w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Lucida Sans Unicode\" w:hAnsi=\"Lucida Sans Unicode\" w:cs=\"Lucida Sans Unicode\"/><w:sz w:val=\"24\"/><w:szCs w:val=\"24\"/>"
  }
 },
 "declaracao": {
  "title": {
   "p": "<w:pPr><w:pStyle w:val=\"NormalWeb\"/><w:spacing w:before=\"366\" w:beforeAutospacing=\"0\" w:after=\"0\" w:afterAutospacing=\"0\"/><w:ind w:left=\"36\"/><w:jc w:val=\"center\"/></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Georgia\" w:hAnsi=\"Georgia\"/><w:color w:val=\"000000\"/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/>"
  },
  "body": {
   "p": "<w:pPr><w:pStyle w:val=\"Default\"/><w:spacing w:line=\"360\" w:lineRule=\"auto\"/><w:ind w:firstLine=\"1418\"/><w:jc w:val=\"both\"/><w:rPr><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/></w:rPr></w:pPr>",
   "r": "<w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/>"
  },
  "blank": {
   "p": "<w:pPr><w:spacing w:line=\"360\" w:lineRule=\"auto\"/><w:ind w:firstLine=\"709\"/><w:jc w:val=\"both\"/><w:rPr><w:rFonts w:ascii=\"Garamond\" w:hAnsi=\"Garamond\" w:cs=\"Times New Roman\"/><w:color w:val=\"000000\" w:themeColor=\"text1\"/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/></w:rPr></w:pPr>",
   "r": ""
  },
  "date": {
   "p": "<w:pPr><w:spacing w:line=\"360\" w:lineRule=\"auto\"/><w:ind w:firstLine=\"709\"/><w:jc w:val=\"right\"/><w:rPr><w:rFonts w:ascii=\"Garamond\" w:hAnsi=\"Garamond\" w:cs=\"Times New Roman\"/><w:color w:val=\"000000\" w:themeColor=\"text1\"/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Garamond\" w:hAnsi=\"Garamond\" w:cs=\"Times New Roman\"/><w:color w:val=\"000000\" w:themeColor=\"text1\"/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/>"
  },
  "line": {
   "p": "<w:pPr><w:spacing w:line=\"360\" w:lineRule=\"auto\"/><w:ind w:firstLine=\"709\"/><w:jc w:val=\"both\"/><w:rPr><w:rFonts w:ascii=\"Garamond\" w:hAnsi=\"Garamond\" w:cs=\"Times New Roman\"/><w:b/><w:color w:val=\"000000\" w:themeColor=\"text1\"/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Garamond\" w:hAnsi=\"Garamond\" w:cs=\"Times New Roman\"/><w:color w:val=\"000000\" w:themeColor=\"text1\"/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/>"
  },
  "sign": {
   "p": "<w:pPr><w:spacing w:line=\"360\" w:lineRule=\"auto\"/><w:ind w:firstLine=\"709\"/><w:jc w:val=\"center\"/><w:rPr><w:rFonts w:ascii=\"Garamond\" w:hAnsi=\"Garamond\" w:cs=\"Times New Roman\"/><w:color w:val=\"000000\" w:themeColor=\"text1\"/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/><w:lang w:val=\"pt-BR\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Garamond\" w:hAnsi=\"Garamond\" w:cs=\"Times New Roman\"/><w:color w:val=\"000000\" w:themeColor=\"text1\"/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/><w:lang w:val=\"pt-BR\"/>"
  },
  "signSub": {
   "p": "<w:pPr><w:spacing w:line=\"360\" w:lineRule=\"auto\"/><w:ind w:firstLine=\"709\"/><w:jc w:val=\"center\"/><w:rPr><w:rFonts w:ascii=\"Garamond\" w:hAnsi=\"Garamond\" w:cs=\"Times New Roman\"/><w:color w:val=\"000000\" w:themeColor=\"text1\"/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/><w:lang w:val=\"pt-BR\"/></w:rPr></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Garamond\" w:hAnsi=\"Garamond\" w:cs=\"Times New Roman\"/><w:color w:val=\"000000\" w:themeColor=\"text1\"/><w:sz w:val=\"28\"/><w:szCs w:val=\"28\"/><w:lang w:val=\"pt-BR\"/>"
  }
 },
 "contrato": {
  "title": {
   "p": "<w:pPr><w:spacing w:before=\"240\" w:after=\"320\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"center\"/></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Trebuchet MS\" w:hAnsi=\"Trebuchet MS\" w:eastAsia=\"Trebuchet MS\"/><w:sz w:val=\"24\"/>"
  },
  "intro": {
   "p": "<w:pPr><w:spacing w:before=\"0\" w:after=\"200\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"both\"/></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Trebuchet MS\" w:hAnsi=\"Trebuchet MS\" w:eastAsia=\"Trebuchet MS\"/><w:sz w:val=\"22\"/>"
  },
  "body": {
   "p": "<w:pPr><w:spacing w:before=\"0\" w:after=\"200\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"both\"/></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Trebuchet MS\" w:hAnsi=\"Trebuchet MS\" w:eastAsia=\"Trebuchet MS\"/><w:sz w:val=\"22\"/>"
  },
  "item": {
   "p": "<w:pPr><w:spacing w:before=\"0\" w:after=\"80\" w:line=\"360\" w:lineRule=\"auto\"/><w:ind w:firstLine=\"700\"/><w:jc w:val=\"both\"/></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Trebuchet MS\" w:hAnsi=\"Trebuchet MS\" w:eastAsia=\"Trebuchet MS\"/><w:sz w:val=\"22\"/>"
  },
  "date": {
   "p": "<w:pPr><w:spacing w:before=\"360\" w:after=\"1200\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"right\"/></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Trebuchet MS\" w:hAnsi=\"Trebuchet MS\" w:eastAsia=\"Trebuchet MS\"/><w:sz w:val=\"22\"/>"
  },
  "sign": {
   "p": "<w:pPr><w:spacing w:before=\"0\" w:after=\"0\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"center\"/></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Trebuchet MS\" w:hAnsi=\"Trebuchet MS\" w:eastAsia=\"Trebuchet MS\"/><w:sz w:val=\"22\"/>"
  },
  "signSub": {
   "p": "<w:pPr><w:spacing w:before=\"0\" w:after=\"0\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"center\"/></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Trebuchet MS\" w:hAnsi=\"Trebuchet MS\" w:eastAsia=\"Trebuchet MS\"/><w:sz w:val=\"22\"/>"
  },
  "spacer": {
   "p": "<w:pPr><w:spacing w:before=\"0\" w:after=\"600\" w:line=\"360\" w:lineRule=\"auto\"/><w:jc w:val=\"both\"/></w:pPr>",
   "r": "<w:rFonts w:ascii=\"Trebuchet MS\" w:hAnsi=\"Trebuchet MS\" w:eastAsia=\"Trebuchet MS\"/><w:sz w:val=\"22\"/>"
  }
 }
} as const;
