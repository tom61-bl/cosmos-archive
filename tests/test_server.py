import unittest
import server


class ServerGuardrailTests(unittest.TestCase):
    def test_lunar_phase_parity_with_js(self):
        oct_1989 = server.compute_lunar_phase(1989, 10, 1)
        self.assertEqual(oct_1989["nameCn"], "新月")
        self.assertLessEqual(oct_1989["illumination"], 3)

        jul_2005 = server.compute_lunar_phase(2005, 7, 13)
        self.assertEqual(jul_2005["nameCn"], "上弦月")
        self.assertGreaterEqual(jul_2005["illumination"], 35)
        self.assertLessEqual(jul_2005["illumination"], 50)

    def test_ssrf_image_url_guardrail(self):
        self.assertTrue(
            server.is_allowed_nasa_image_url(
                "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2025/july/test.jpg"
            )
        )
        self.assertTrue(
            server.is_allowed_nasa_image_url("https://apod.nasa.gov/apod/image/2507/test.jpg")
        )
        # Reject insecure schemes, spoofing, credential tricks, and non-NASA hosts
        for bad in [
            "",
            "http://assets.science.nasa.gov/test.jpg",
            "https://evil.example.com/assets.science.nasa.gov/test.jpg",
            "https://assets.science.nasa.gov@evil.example.com/test.jpg",
            "file:///etc/passwd",
            "https://assets.science.nasa.gov/test.jpg\r\nX-Injected: 1",
        ]:
            self.assertFalse(server.is_allowed_nasa_image_url(bad), f"Should reject {bad!r}")


if __name__ == "__main__":
    unittest.main()
