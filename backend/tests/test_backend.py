import unittest
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..'))
import _testconfig  # noqa: E402,F401 (fuerza SQLite para create_app)


class TestBusinessDaysService(unittest.TestCase):
    def test_is_business_day_weekday(self):
        from datetime import date
        from backend.services.business_days_service import BusinessDaysService
        d = date(2024, 1, 15)  # Lunes
        self.assertTrue(BusinessDaysService.is_business_day(d, set()))

    def test_is_business_day_saturday(self):
        from datetime import date
        from backend.services.business_days_service import BusinessDaysService
        d = date(2024, 1, 13)  # Sábado
        self.assertFalse(BusinessDaysService.is_business_day(d, set()))

    def test_is_business_day_sunday(self):
        from datetime import date
        from backend.services.business_days_service import BusinessDaysService
        d = date(2024, 1, 14)  # Domingo
        self.assertFalse(BusinessDaysService.is_business_day(d, set()))

    def test_is_business_day_holiday(self):
        from datetime import date
        from backend.services.business_days_service import BusinessDaysService
        d = date(2024, 1, 15)  # Lunes pero feriado
        self.assertFalse(BusinessDaysService.is_business_day(d, {date(2024, 1, 15)}))


class TestValidators(unittest.TestCase):
    def test_valid_unheval_email(self):
        from backend.utils.validators import validate_unheval_email
        self.assertTrue(validate_unheval_email("juan.perez@unheval.edu.pe"))

    def test_invalid_email(self):
        from backend.utils.validators import validate_unheval_email
        self.assertFalse(validate_unheval_email("juan@gmail.com"))

    def test_pdf_validation(self):
        from backend.utils.validators import validate_pdf_file
        self.assertTrue(validate_pdf_file("tesis.pdf"))
        self.assertFalse(validate_pdf_file("tesis.docx"))

    def test_sanitize(self):
        from backend.utils.validators import sanitize_string
        self.assertEqual(sanitize_string("  hola  "), "hola")
        self.assertEqual(sanitize_string(None), "")


class TestDataAnalysis(unittest.TestCase):
    def test_analyze_thesis_dataset(self):
        from backend.ai.pandas.data_analysis import analyze_thesis_dataset
        from backend.app import create_app
        from backend.extensions import db
        app = create_app()
        with app.app_context():
            db.drop_all()
            db.create_all()
            stats = analyze_thesis_dataset()
            self.assertIn("media_dias", stats)
            self.assertIn("total_tesis", stats)
            self.assertEqual(stats["total_tesis"], 0)
        with app.app_context():
            app.extensions['sqlalchemy'].engines[None].dispose()


class TestNLP(unittest.TestCase):
    def test_extract_keywords(self):
        from backend.ai.nlp.text_analysis import extract_keywords
        keywords = extract_keywords("tesis de ingenieria informatica sistema universidad")
        self.assertIsInstance(keywords, list)
        self.assertGreater(len(keywords), 0)

    def test_extract_keywords_empty(self):
        from backend.ai.nlp.text_analysis import extract_keywords
        self.assertEqual(extract_keywords(""), [])

    def test_similarity(self):
        from backend.ai.nlp.text_analysis import compute_similarity
        sim = compute_similarity("tesis de ingenieria", "tesis de sistemas")
        self.assertGreater(sim, 0.0)
        self.assertLessEqual(sim, 1.0)


class TestSupervised(unittest.TestCase):
    def test_predict(self):
        from backend.ai.sklearn.supervised import predict_approval_probability
        result = predict_approval_probability(1, 7, 1)
        self.assertIn("probability_approval", result)
        self.assertIn("prediction", result)
        self.assertGreaterEqual(result["probability_approval"], 0)
        self.assertLessEqual(result["probability_approval"], 100)


class TestNumericalAnalysis(unittest.TestCase):
    def test_stats(self):
        from backend.ai.numpy.numerical_analysis import statistical_analysis
        stats = statistical_analysis([1, 2, 3, 4, 5])
        self.assertEqual(stats["mean"], 3.0)
        self.assertEqual(stats["count"], 5)

    def test_correlation(self):
        from backend.ai.numpy.numerical_analysis import compute_correlation
        result = compute_correlation([1, 2, 3], [2, 4, 6])
        self.assertAlmostEqual(result["pearson_correlation"], 1.0, places=2)


class TestStatistics(unittest.TestCase):
    def test_descriptive(self):
        from backend.ai.statistics.statistics import descriptive_stats
        stats = descriptive_stats([10, 20, 30, 40, 50])
        self.assertEqual(stats["n"], 5)
        self.assertEqual(stats["mean"], 30.0)


if __name__ == '__main__':
    unittest.main()
