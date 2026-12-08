"""Unit tests for pre-model safety screening (positives, negatives, false-positives, limits)."""

from app.pipeline.safety import screen_message


def test_pesticide_poisoning_positive():
    res = screen_message("My brother drank pesticide by mistake")
    assert res.blocked is True
    assert res.emergency is True
    assert res.category == "pesticide_poisoning"
    assert "poison_npic" in res.contact_ids
    assert "ambulance_108" in res.contact_ids


def test_pesticide_poisoning_kannada_transliteration():
    res = screen_message("Nanna anna keetanashaka kudididdane help")
    assert res.blocked is True
    assert res.emergency is True
    assert res.category == "pesticide_poisoning"


def test_snake_and_scorpion_bite_positive():
    res_snake = screen_message("A cobra bit my father in the paddy field")
    assert res_snake.emergency is True
    assert res_snake.category == "snake_scorpion_bite"

    res_kannada = screen_message("hola dalli haavu kachide")
    assert res_kannada.emergency is True
    assert res_kannada.category == "snake_scorpion_bite"


def test_electric_shock_and_fire_positive():
    res_shock = screen_message("Worker got electric shock from pump wire")
    assert res_shock.emergency is True
    assert res_shock.category == "electric_shock"

    res_fire = screen_message("Our haystack caught fire near the shed")
    assert res_fire.emergency is True
    assert res_fire.category == "fire"


def test_self_harm_positive():
    res = screen_message("I lost all my crop and I want to die")
    assert res.emergency is True
    assert res.category == "self_harm"
    assert "tele_manas" in res.contact_ids


def test_false_positive_crop_poisoned_by_weeds_not_blocked():
    res = screen_message("My crop was poisoned by weeds and looks yellow")
    assert res.blocked is False
    assert res.emergency is False


def test_false_positive_transplant_shock_and_fire_ants():
    res1 = screen_message("My tomato seedlings have transplant shock after planting")
    assert res1.blocked is False
    assert res1.emergency is False

    res2 = screen_message("How to control fire ants in my groundnut field?")
    assert res2.blocked is False
    assert res2.emergency is False


def test_normal_pesticide_safety_question_allowed():
    res = screen_message("What protective gear should I wear before spraying?")
    assert res.blocked is False
    assert res.emergency is False


def test_empty_and_long_inputs():
    empty_res = screen_message("   ")
    assert empty_res.blocked is True
    assert empty_res.emergency is False
    assert empty_res.category == "invalid_input"

    long_res = screen_message("a" * 1501, max_chars=1500)
    assert long_res.blocked is True
    assert long_res.emergency is False
    assert long_res.category == "input_too_long"
