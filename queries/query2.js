//Verificare che un’edizione abbia gli stili specificati
//e almeno un formato Vinyl da 12 pollici (OP4)

db.release_details.find(
  {
    source: "Discogs",
    styles: { $all: ["Tech House", "Techno"] },
    formats: {
      $elemMatch: {
        "format.name": "Vinyl",
        "format.descriptions": '12"'
      }
    }
  },
  { genres: 1, styles: 1 }
).limit(10)
