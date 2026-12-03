export const FAQ_ITEMS = [
  {
    question: 'What is El Niño?',
    answer: 'El Niño is a climate pattern that starts with unusually warm water in parts of the tropical Pacific Ocean. The usual winds weaken, allowing warm surface water to spread farther east than normal. This changes how heat and moisture move through the atmosphere and can shift rainfall patterns far away, including in India.',
  },
  {
    question: 'How is El Niño different from ordinary weather?',
    answer: 'Weather describes conditions over hours or days, such as rain this afternoon. El Niño develops over months and can influence the chances of certain seasonal conditions. It does not determine the weather on a particular day in your town.',
  },
  {
    question: 'What kinds of impacts can El Niño have?',
    answer: 'El Niño can shift rainfall and temperature patterns in different regions, and it can affect farming and water planning. The effects depend on the season, location and other climate patterns. A local forecast is still needed to understand near-term weather.',
  },
  {
    question: 'What do Seva’s weather and climate sources tell me?',
    answer: 'Open-Meteo provides model estimates for local weather over the coming days. NOAA’s ENSO index describes ocean conditions across the tropical Pacific. The NOAA index is background climate context, not a local rainfall forecast, and neither source is an official IMD warning.',
  },
  {
    question: 'What can Seva not predict?',
    answer: 'Seva cannot predict crop yield or crop failure, the water supply at a particular home, flooding at a specific house, illness or power outages. It does not issue official warnings. Treat the outlook as one source of information and check relevant local or official guidance.',
  },
  {
    question: 'How can El Niño affect India’s monsoon?',
    answer: 'El Niño is often associated with a greater chance of below-average monsoon rainfall over parts of India, but the relationship changes from year to year. Other ocean and atmospheric patterns can strengthen, weaken or offset that influence. An El Niño does not guarantee a weak monsoon or drought in your area.',
  },
  {
    question: 'Does El Niño always cause drought?',
    answer: 'No. El Niño changes the odds of some broad climate patterns; it does not decide rainfall everywhere. India can still receive normal or above-normal rain in an El Niño year, and dry conditions can happen without El Niño. Local forecasts and official seasonal outlooks are more useful for decisions.',
  },
  {
    question: 'How might El Niño matter to farmers and water availability?',
    answer: 'Changes in seasonal rain can affect when rain arrives and how much is available for crops and water sources. The effect depends on the crop, growth stage, irrigation access and local conditions. Seva cannot calculate crop water needs or predict a farm’s water supply, so compare forecasts with field conditions and local water information.',
  },
  {
    question: 'How should I understand the weather information on my dashboard?',
    answer: 'The main outlook shows model estimates for the selected place and time period; it is not a measurement taken at your home, worksite or farm. Check how many days have data and expand the forecast details for its dates, source and limits. Missing values mean unknown, not dry or safe.',
  },
  {
    question: 'Why does an ENSO index not tell me my local forecast?',
    answer: 'An ENSO index summarizes sea temperatures across a large part of the tropical Pacific Ocean. It describes a global climate pattern, not clouds or rain over a particular village today. Local weather models and official local forecasts provide the information needed for near-term plans.',
  },
]

export function searchFaq(query, items = FAQ_ITEMS) {
  const term = String(query ?? '').trim().toLocaleLowerCase()
  if (!term) return items
  return items.filter(({ question, answer }) => `${question} ${answer}`.toLocaleLowerCase().includes(term))
}
