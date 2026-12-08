"""JSON tool schemas reusable in Phase 2 OpenAI function calling."""

from __future__ import annotations

from typing import Any

TOOL_SCHEMAS: list[dict[str, Any]] = [
    {
        "type": "function",
        "name": "get_weather_forecast",
        "description": (
            "Fetch multi-day weather forecast for an Indian district or town using Open-Meteo "
            "and derive plain-language spraying, irrigation, and harvesting advice."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "location": {
                    "type": "string",
                    "description": "District or town name, e.g. 'Mandya' or 'Dharwad'.",
                },
                "days": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 7,
                    "default": 3,
                    "description": "Number of forecast days to return (1 to 7).",
                },
            },
            "required": ["location"],
            "additionalProperties": False,
        },
    },
    {
        "type": "function",
        "name": "get_helpline_contacts",
        "description": "Retrieve verified farmer or emergency helpline contact numbers for a given topic.",
        "parameters": {
            "type": "object",
            "properties": {
                "topic": {
                    "type": "string",
                    "description": "Topic such as 'crop_advisory', 'pest_disease', 'schemes', or 'emergency'.",
                }
            },
            "required": ["topic"],
            "additionalProperties": False,
        },
    },
    {
        "type": "function",
        "name": "get_service_or_mandi_demo",
        "description": (
            "Return clearly labelled DEMO sample mandi prices or service status. "
            "Must never be presented as live official market prices."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "crop": {
                    "type": "string",
                    "description": "Commodity or crop identifier, e.g. 'tomato', 'ragi', 'onion'.",
                },
                "location": {
                    "type": "string",
                    "description": "District or market area name.",
                },
            },
            "required": ["crop"],
            "additionalProperties": False,
        },
    },
]
