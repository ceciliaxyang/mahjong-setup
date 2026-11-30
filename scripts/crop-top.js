ObjC.import('AppKit'); ObjC.import('Quartz');
// Crops a PNG to its top-left w × h, in place (used by export-icons.sh: macOS only, no installs).
// osascript -l JavaScript scripts/crop-top.js <file> <w> <h>
function run(argv) {
  const [file, w, h] = [argv[0], +argv[1], +argv[2]];
  const img = $.NSImage.alloc.initWithContentsOfFile(file);
  const rep = $.NSBitmapImageRep.imageRepWithData(img.TIFFRepresentation);
  const cg = rep.CGImage;
  const cut = $.CGImageCreateWithImageInRect(cg, $.CGRectMake(0, 0, w, h));
  const out = $.NSBitmapImageRep.alloc.initWithCGImage(cut);
  out.representationUsingTypeProperties($.NSBitmapImageFileTypePNG, $()).writeToFileAtomically(file, true);
  return 'ok ' + $.CGImageGetWidth(cut) + 'x' + $.CGImageGetHeight(cut);
}
