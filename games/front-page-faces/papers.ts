// Each player's card is its own rival paper.
export const papers = ['The Sofa Times','The Daily Giggle','The Couch Chronicle','The Snack Gazette','The Pajama Post',
  'The Nap Tribune','The Cookie Courier','The Silly Herald','The Sock Bulletin','The Kitchen Star']
// Small print on the big page. It jokes about the newspaper, never about a person or a face.
export const smallPrint = ['Experts are baffled.','Weather: sunny, with a chance of giggles.','More on pages 2, 3 and 97.',
  'The cat declined to comment.','Scientists are taking notes.','Local goose demands answers.','Free sock inside.',
  'Printed on real pretend paper.','Tomorrow: soup.','This story is still developing. So is the photo.',
  'Our reporter dropped his sandwich.','Crossword cancelled due to excitement.']
/** Ten players get ten different lines, and an encore repeats its own. */
export const printLine = (seat:number,step:number) => smallPrint[(seat-1+step*3)%smallPrint.length]
