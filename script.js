// Configuration de la visualisation
const width = 900;
const height = 700;

// Création du SVG
const svg = d3
  .select("#map-container")
  .append("svg")
  .attr("width", width)
  .attr("height", height)
  .attr("viewBox", "0 0 " + width + " " + height)
  .attr("preserveAspectRatio", "xMidYMid meet");

// Projection de la carte
const projection = d3
  .geoConicConformal()
  .center([2.454071, 46.279229])
  .scale(2800);

const path = d3.geoPath().projection(projection);

// Échelle de couleurs
const color = d3.scaleSequential(d3.interpolateYlOrRd);

// Variables globales pour les données
let json = null;
let cleanData = null;

// Tooltip
const tooltip = d3.select("#tooltip");

// Chargement des données CSV
d3.csv("mesDonnes.csv").then(function (data) {
  // Filtrer les données pour ne garder que les lignes où L_TYP_REG_DECHET === "DEEE"
  cleanData = data.filter(function (row) {
    return row.L_TYP_REG_DECHET === "DEEE";
  });

  // Chargement du GeoJSON des départements
  d3.json("departements-version-simplifiee.geojson").then(function (geoJson) {
    json = geoJson;

    // Traitement des données créer un tableau de valeurs annuelles pour chaque département
    // On parcourt les départements du GeoJSON un par un
    for (var j = 0; j < json.features.length; j++) {
      var departement = json.features[j];

      // Le code du département
      var codeDep =
        departement.properties.code ||
        departement.properties.CODE_DEPT ||
        departement.properties.code_dept ||
        departement.properties.insee;

      // Filtrer les données pour ce département (remplace le find par un filter)
      var donneesDepartement = cleanData.filter(function (row) {
        return (
          row.C_DEPT === codeDep ||
          row.CODE_DEPT === codeDep ||
          row.code_dept === codeDep ||
          row.code === codeDep
        );
      });

      // Créer un tableau des valeurs par année (indexé par année en string)
      var valeursParAnnee = {};
      donneesDepartement.forEach(function (row) {
        var annee = row.ANNEE;
        // Gérer le format français des nombres (virgule au lieu de point)
        var tonnageStr = (row.TONNAGE_T || "0").replace(/,/g, ".");
        var tonnage = parseFloat(tonnageStr) || 0;
        valeursParAnnee[annee] = tonnage;
      });

      // Stocker les valeurs dans les propriétés du département
      departement.properties.values = valeursParAnnee;
    }

    // Calculer le domaine de l'échelle de couleurs avec d3.min et d3.max
    var allValues = [];
    json.features.forEach(function (dep) {
      Object.values(dep.properties.values || {}).forEach(function (val) {
        if (val && !isNaN(val)) {
          allValues.push(val);
        }
      });
    });

    const minValue = 0;
    const maxValue = 10000;

    color.domain([minValue, maxValue]);

    // Créer la légende
    createLegend(minValue, maxValue);

    // Dessiner la carte pour l'année initiale (2009)
    drawMap("2009");

    // Ajouter le listener sur le slider
    d3.select("#slider").on("input", function () {
      drawMap(String(2009 + 2 * this.value));
    });
  });
});

// Fonction pour dessiner la carte pour une année donnée
function drawMap(currentYear) {
  // Mettre à jour le texte sous le slider
  d3.select("#day").html(currentYear);

  // Dessiner les départements
  var carte = svg.selectAll("path").data(json.features);

  carte
    .join("path")
    .attr("class", "departement")
    .attr("d", path)
    .style("fill", function (d) {
      var value = d.properties.values[currentYear];
      if (value === undefined || isNaN(value)) {
        return "#ccc";
      }
      return color(value);
    })
    .on("mouseover", function (event, d) {
      var value = d.properties.values[currentYear] || 0;
      var nomDep = d.properties.nom || "Département inconnu";

      tooltip
        .style("left", event.pageX + 10 + "px")
        .style("top", event.pageY - 10 + "px")
        .html(
          "<strong>" +
            nomDep +
            "</strong><br/>Année: " +
            currentYear +
            "<br/>Tonnage: " +
            value.toLocaleString("fr-FR") +
            " tonnes"
        )
        .classed("visible", true);
    })
    .on("mousemove", function (event) {
      tooltip
        .style("left", event.pageX + 10 + "px")
        .style("top", event.pageY - 10 + "px");
    })
    .on("mouseout", function () {
      tooltip.classed("visible", false);
    });
}

// Fonction pour créer la légende
function createLegend(minValue, maxValue) {
  const legendContent = d3.select("#legend-content");
  legendContent.html(""); // Vider la légende

  const steps = 10;
  const stepValue = (maxValue - minValue) / steps;

  for (let i = 0; i <= steps; i++) {
    const value = minValue + stepValue * i;
    const legendItem = legendContent.append("div").attr("class", "legend-item");

    legendItem
      .append("div")
      .attr("class", "legend-color")
      .style("background-color", color(value));

    legendItem.append("span").text(Math.round(value).toLocaleString("fr-FR"));
  }
}
