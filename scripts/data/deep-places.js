/* Local facts for the four primary cities: places to shoot, and the localities people search for.
   Only stable, well-known facts. No prices, no counts, no studio names. */
const CITY_SLUGS = ["hyderabad", "bengaluru", "vijayawada", "visakhapatnam"];

// t = tags used to pick places per shoot type: heritage, water, garden, sunrise, sunset, city, night
const PLACES = {
  hyderabad: [
    { n: "Charminar and Laad Bazaar", t: ["heritage", "city", "night"], w: "Arches, bangle lanes and pearl shops give couple and festive shoots colour and texture.", tip: "Go at sunrise before the lanes fill. Evenings are lively but crowded." },
    { n: "Golconda Fort", t: ["heritage", "sunset"], w: "Stone ramparts and long corridors suit royal-style couple portraits.", tip: "Late afternoon turns the walls golden. Check entry timings and tripod rules." },
    { n: "Chowmahalla Palace", t: ["heritage", "garden"], w: "Courtyards, a fountain and chandeliered halls give a palace backdrop without leaving the city.", tip: "Mornings are quieter. Confirm shoot permission with the palace office." },
    { n: "Hussain Sagar and Necklace Road", t: ["water", "sunset", "night"], w: "Water, the Buddha statue and the skyline suit sunset and blue-hour shots.", tip: "Blue hour is best. Weekends are busy." },
    { n: "Taramati Baradari", t: ["heritage", "sunset"], w: "Historic pavilions with open sky and a quiet heritage feel.", tip: "Soft evening light. Ask about permissions." },
    { n: "Qutb Shahi Tombs", t: ["heritage", "garden", "sunrise"], w: "Domes and lawns give symmetrical frames for classic portraits.", tip: "Early morning for empty frames." },
  ],
  bengaluru: [
    { n: "Lalbagh Botanical Garden", t: ["garden", "sunrise", "heritage"], w: "The glass house, old trees and lakeside paths make green, soft-light portraits.", tip: "Weekday mornings are calm. Check commercial-shoot rules at the gate." },
    { n: "Cubbon Park and Vidhana Soudha", t: ["garden", "heritage", "city"], w: "Red-and-white heritage buildings beside tree-lined paths.", tip: "Early morning avoids joggers and crowds." },
    { n: "Bangalore Palace", t: ["heritage", "garden"], w: "Tudor-style towers and large lawns suit royal and event shoots.", tip: "Palace grounds have their own shoot arrangements. Plan ahead." },
    { n: "Nandi Hills at sunrise", t: ["sunrise", "city"], w: "Mist, hills and dawn light for couple and travel-style shots.", tip: "Leave before dawn. Weekends fill quickly." },
    { n: "Ulsoor Lake", t: ["water", "sunset"], w: "A calm lake with boats and city views in the evening.", tip: "Go for sunset. Wind picks up on open stretches." },
    { n: "Cantonment and Church Street", t: ["city", "heritage", "night"], w: "Colonial lanes, cafes and street lights for relaxed urban portraits.", tip: "Evenings give warm streetlight tones. Keep outfit changes simple." },
  ],
  vijayawada: [
    { n: "Prakasam Barrage at golden hour", t: ["water", "sunset", "night"], w: "A long barrage over the Krishna with city lights glowing at dusk.", tip: "Come just before sunset. Traffic builds in the evening." },
    { n: "Bhavani Island", t: ["water", "garden", "sunrise"], w: "A river island with boats, trees and open lawns for relaxed couple shots.", tip: "Boat timings matter. Check the schedule before you plan the shoot." },
    { n: "Undavalli Caves", t: ["heritage", "sunrise"], w: "Rock-cut halls and carved pillars on a quiet hillside.", tip: "Mornings are softer. Check entry hours." },
    { n: "Kanaka Durga Temple and Indrakeeladri", t: ["heritage", "city"], w: "A hilltop temple and festival lights, especially around Dasara.", tip: "Photography inside the temple is restricted. Plan exterior frames." },
    { n: "Gandhi Hill and city lights", t: ["night", "city"], w: "A hilltop with a city view that lights up after dark.", tip: "Go at dusk for light and for the city glow." },
    { n: "Kondapalli Fort", t: ["heritage", "sunset", "garden"], w: "Hill fort ruins with open views for heritage-style portraits.", tip: "Allow travel time from the city and plan for daylight." },
  ],
  visakhapatnam: [
    { n: "RK Beach and the Victory at Sea memorial", t: ["water", "sunrise", "city"], w: "A long city beach with a memorial and a lively promenade.", tip: "Sunrise is quiet. Evenings are busy." },
    { n: "Rushikonda Beach", t: ["water", "sunrise", "sunset"], w: "Wide golden sand, clear water and hills in the frame.", tip: "Go early to beat the crowds. Check tide and flag-zones before shooting." },
    { n: "Kailasagiri and its ropeway", t: ["sunset", "city", "garden"], w: "Hilltop views over the bay with gardens and viewpoints.", tip: "Late afternoon gives the best light. Allow time for the ropeway." },
    { n: "Yarada Beach", t: ["water", "sunrise"], w: "A quiet, hill-edged beach away from city crowds.", tip: "Travel time is longer, so plan the day with food and water." },
    { n: "Bheemili Beach", t: ["water", "heritage", "sunrise"], w: "A calm beach with old colonial remains nearby.", tip: "Morning gives quiet beach frames." },
    { n: "Araku Valley and Borra Caves", t: ["garden", "sunrise"], w: "Coffee plantations, hills and mist for a travel-style shoot.", tip: "A full-day trip. Plan travel and weather with your photographer." },
  ],
};

// Localities: name, slug, short character, ordered notes. sp = nearby shoot spots, vn = venue types.
const LOCALITIES = {
  hyderabad: [
    { n: "Kukatpally", s: "kukatpally", v: "A dense north-west residential hub where families live in large apartment communities.", sp: ["KPHB colony lanes", "Kukatpally lake side and nearby parks", "the Hitec City and Nizampet side"], vn: "function halls on the KPHB main road and community halls inside apartment complexes", acc: "Quick to reach from Miyapur, Nizampet and Madhapur." },
    { n: "Secunderabad", s: "secunderabad", v: "A cantonment-era twin city with a mix of old churches, clubs and big family functions.", sp: ["Secunderabad Clock Tower", "Sanjeevaiah Park by Hussain Sagar", "the Parade Grounds area"], vn: "clubs, hotels and function halls around Paradise and the cantonment", acc: "Well connected by metro and the rail station." },
    { n: "Manikonda", s: "manikonda", v: "A growing residential area beside Gachibowli with new villas, lakes and open plots.", sp: ["Neknampur lake side", "Alkapoor Township roads", "the Gandipet and Osman Sagar side"], vn: "farmhouses and halls toward Narsingi and Gandipet", acc: "Close to the Outer Ring Road for travel to farmhouse venues." },
    { n: "Miyapur", s: "miyapur", v: "A metro terminus and a busy family area in the north-west.", sp: ["Hafeezpet lanes", "nearby lakes and parks", "the Bachupally side"], vn: "banquet halls near Miyapur X Roads and community halls in apartment complexes", acc: "At the end of the metro line, so city shoots are easy to reach." },
    { n: "Banjara Hills", s: "banjara-hills", v: "An upscale part of the city with boutique hotels, cafes and film-industry connections.", sp: ["Road No. 12 cafes and boutiques", "Jalagam Vengal Rao Park", "the Jubilee Hills side"], vn: "five-star hotels and boutique banquet venues", acc: "Central, with quick access to Madhapur and the old city." },
    { n: "Jubilee Hills", s: "jubilee-hills", v: "A leafy, high-end neighbourhood with film studios, cafes and well-kept bungalows.", sp: ["Peddamma Thalli temple area", "KBR National Park edge", "Road No. 36 cafes"], vn: "bungalow lawns, private clubs and boutique venues", acc: "Between Banjara Hills and Madhapur." },
    { n: "Madhapur", s: "madhapur", v: "The IT corridor beside Hitec City, full of offices, cafes and open-air hangouts.", sp: ["Durgam Cheruvu cable bridge", "Shilparamam crafts village", "Inorbit and cafe streets"], vn: "hotels and banquet halls near Hitec City", acc: "The easiest link between the city centre and Gachibowli." },
    { n: "Gachibowli", s: "gachibowli", v: "A financial and tech district with tall glass towers and wide roads.", sp: ["the Financial District towers", "ISB and university campuses", "Durgam Cheruvu and the Botanical Garden nearby"], vn: "convention centres, resorts and farmhouses on the western side", acc: "Next to the Outer Ring Road and the airport route." },
  ],
  bengaluru: [
    { n: "Koramangala", s: "koramangala", v: "A cafe-dense neighbourhood with startups, bookshops and green side-streets.", sp: ["80 Feet Road cafes", "Koramangala indoor-stadium side", "the Jyoti Nivas side lanes"], vn: "banquet halls and boutique venues near the inner ring road", acc: "Central south Bengaluru, close to HSR and Indiranagar." },
    { n: "Indiranagar", s: "indiranagar", v: "A busy, stylish area with the 100 Feet Road strip, cafes and tree-lined residential lanes.", sp: ["100 Feet Road and CMH Road cafes", "Defence Colony lanes", "Ulsoor Lake nearby"], vn: "boutique venues, clubs and hotels near Old Madras Road", acc: "Direct metro access and quick roads to MG Road." },
    { n: "Whitefield", s: "whitefield", v: "An eastern IT suburb with big gated communities and resort-style venues.", sp: ["Varthur lake side", "Kadugodi Tree Park", "the Hope Farm side"], vn: "resorts, convention centres and club lawns", acc: "Far from the centre, so travel time is planned in." },
    { n: "HSR Layout", s: "hsr-layout", v: "A planned layout of numbered sectors with parks, startups and young families.", sp: ["Agara lake side", "sector parks and cafes", "the Bellandur lakes side"], vn: "banquet halls and community halls inside sector roads", acc: "Close to Koramangala and the Outer Ring Road." },
    { n: "Jayanagar", s: "jayanagar", v: "An old, tidy south Bengaluru area known for its shopping complex, temples and Lalbagh nearby.", sp: ["Lalbagh Botanical Garden", "Jayanagar 4th Block shopping complex", "Ragigudda temple side"], vn: "traditional kalyana mantapas and community halls", acc: "Central south Bengaluru, close to the metro." },
    { n: "Electronic City", s: "electronic-city", v: "A large tech campus belt on Hosur Road with towers, townships and resorts further out.", sp: ["the Hosur Road corridor", "lakes toward Heelalige and Chandapura", "Neeladri Road side"], vn: "township halls and resorts toward Anekal", acc: "Far south of the city, so travel time is planned in." },
  ],
  vijayawada: [
    { n: "Benz Circle", s: "benz-circle", v: "A busy junction on the Bandar Road side with shops, showrooms and restaurants.", sp: ["the Benz Circle flyover at night", "the MG Road side", "Siddhartha college lanes"], vn: "function halls and hotels along MG Road", acc: "Central and easy to reach from the barrage and station." },
    { n: "Governorpet", s: "governorpet", v: "An old commercial heart of the city with lanes, hotels and traditional shops.", sp: ["the old commercial lanes", "Gandhi Hill nearby", "the Besant Road side"], vn: "hotels and halls around the old city and Eluru Road", acc: "Close to the railway station and bus stand." },
    { n: "Gunadala", s: "gunadala", v: "Known for its hilltop Mary Matha shrine and a quiet residential feel.", sp: ["Gunadala hill and shrine", "the road toward the barrage", "river-side lanes"], vn: "community halls and small function halls", acc: "On the east side of the city, close to the railway lines." },
    { n: "Patamata", s: "patamata", v: "A residential area on the Bandar Road side beside Auto Nagar.", sp: ["Bandar Road lanes", "the Patamata Lanka side", "river-side open areas"], vn: "family function halls and apartment-complex halls", acc: "Connected by the main road to the city centre." },
    { n: "Bhavanipuram", s: "bhavanipuram", v: "A fast-growing area on the river side of the city, close to the Bhavani Island approach.", sp: ["Krishna river side", "approaches toward Bhavani Island", "open grounds on the outskirts"], vn: "farmhouses and halls on the outskirts", acc: "On the west side, with quick access to the riverfront." },
  ],
  visakhapatnam: [
    { n: "MVP Colony", s: "mvp-colony", v: "A leafy residential layout close to the beach road with parks and family homes.", sp: ["VUDA Park and Beach Road", "MVP Double Road cafes", "RK Beach nearby"], vn: "function halls and hotels near the beach road", acc: "Minutes from RK Beach and the city centre." },
    { n: "Dwaraka Nagar", s: "dwaraka-nagar", v: "The city centre of Visakhapatnam, with shops, hotels and busy commercial lanes.", sp: ["Diamond Park", "Jagadamba Junction lanes", "the old town side"], vn: "city-centre hotels and halls", acc: "The easiest base for shoots across the city." },
    { n: "Madhurawada", s: "madhurawada", v: "A growing IT and residential area on the road toward Bheemili.", sp: ["Rushikonda side", "hill roads toward Bheemili", "new layout parks"], vn: "convention halls and resorts toward the highway", acc: "North of the city, close to the beach and IT parks." },
    { n: "Rushikonda", s: "rushikonda", v: "A hill and beach area known for its golden sand and wide views.", sp: ["Rushikonda Beach", "hill-top views", "resorts along the coast"], vn: "beachfront and hill resorts", acc: "On the coastal road, about a short drive north of the city." },
    { n: "Gajuwaka", s: "gajuwaka", v: "An industrial township near the steel plant and port, with a strong family community.", sp: ["township parks", "roads toward the port", "temple streets"], vn: "community halls, township venues and function halls", acc: "On the south-west side, with its own shopping streets." },
  ],
};

module.exports = { CITY_SLUGS, PLACES, LOCALITIES };
