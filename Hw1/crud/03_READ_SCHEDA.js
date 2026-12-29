db = db.getSiblingDB("music_catalog_structured");

const releaseDiscogs = "discogs:release:99999001";
const releaseMusicBrainz = "musicbrainz:release:00000000-0000-0000-0000-000000000001";
const artista = "discogs:artist:99999001";
const etichetta = "discogs:label:99999001";
const traccia1 = releaseDiscogs + "#track:0:0";
const traccia2 = releaseDiscogs + "#track:0:1";
const creditoTraccia1 = traccia1 + "#artist:0";
const creditoTraccia2 = traccia2 + "#artist:0";
const creditoArtista = releaseDiscogs + "#main-artist:0";
const creditoEtichetta = releaseDiscogs + "#label:0";
const collegamento = releaseMusicBrainz + "->" + releaseDiscogs;

//OP2: Consultare le tracce di un’edizione
db.tracks.aggregate([ 
  { $match: { release_id: releaseDiscogs } }, //match sulle tracce con lo stesso id
  {
    $set: {
      //_id: discogs:release:99999001#track:0:0;
      //primo split separa in "discogs:release:99999001" e "0:0" 
      __crud_track_id_parts: {
        //secondo split, fatto su #track: "0:0" dieventa "0" e "0"
          //il primo indica l'ordine del supporto, il secondo la posizione della traccia
        $split: [{ $arrayElemAt: [{ $split: ["$_id", "#track:"] }, 1] }, ":"],
      },
    },
  },
  {
    //creaimo due campi numerici temporali
    $set: {
      //__crud_media_order mantiene il primo valore numerico di #track
      __crud_media_order: {
        $convert: { input: { $arrayElemAt: ["$__crud_track_id_parts", 0] }, to: "int", onError: 0, onNull: 0 },
      },
      //__crud_track_order mantiene il secondo valore numerico di #track
      __crud_track_order: {
        $convert: { input: { $arrayElemAt: ["$__crud_track_id_parts", 1] }, to: "int", onError: 0, onNull: 0 },
      },
    },
  },
  { $sort: { __crud_media_order: 1, __crud_track_order: 1 } },
  { $unset: ["__crud_track_id_parts", "__crud_media_order", "__crud_track_order"] },
]);

//OP3: Consultare i crediti artistici di un’edizione
//abbina artist_id del credito con _id nella collezione artists
db.release_artists.aggregate([
  { $match: { release_id: releaseDiscogs } },
  //unisce ad ogni credito il documento dell'artista il cui _id coincide con artist_id in relase_artist
  { $lookup: { from: "artists", localField: "artist_id", foreignField: "_id", as: "artista" } },
  //scegliamo i campi da visionare
  { $project: { credit_type: 1, role: 1, name_at_credit: 1, "artista.name": 1 } },
]);

//OP4: scheda, dettagli ed etichetta di un'edizione
//release_details usa lo stesso _id della release
db.releases.findOne({ _id: releaseDiscogs });
db.release_details.findOne({ _id: releaseDiscogs });
db.release_labels.findOne({ _id: creditoEtichetta, release_id: releaseDiscogs });
