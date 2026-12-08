/**
 * OpenAI-compatible function/tool calling definitions for Groq chat completions.
 */

export interface ChatToolSchema {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: {
      type: "object";
      properties: Record<string, unknown>;
      required: string[];
      additionalProperties: boolean;
    };
  };
}

export const GROQ_TOOL_SCHEMAS: ChatToolSchema[] = [
  {
    type: "function",
    function: {
      name: "get_weather_forecast",
      description:
        "Fetch multi-day weather forecast for an Indian district or town using Open-Meteo " +
        "and derive plain-language spraying, irrigation, and harvesting advice.",
      parameters: {
        type: "object",
        properties: {
          location: {
            type: "string",
            description: "District or town name, e.g. 'Mandya' or 'Dharwad'.",
          },
          days: {
            type: "integer",
            minimum: 1,
            maximum: 7,
            description: "Number of forecast days to return (1 to 7). Defaults to 3.",
          },
        },
        required: ["location"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_helpline_contacts",
      description:
        "Retrieve verified farmer or emergency helpline contact numbers for a given topic.",
      parameters: {
        type: "object",
        properties: {
          topic: {
            type: "string",
            description:
              "Topic such as 'crop_advisory', 'pest_disease', 'schemes', or 'emergency'.",
          },
        },
        required: ["topic"],
        additionalProperties: false,
      },
    },
  },
];
