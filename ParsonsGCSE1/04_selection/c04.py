speed = int(input("Enter your speed in mph: "))
if speed > 70:
    print("Speeding - slow down!")
elif speed >= 40:
    print("Acceptable speed - drive carefully")
else:
    print("Too slow - this road has a 40 mph minimum")
elif speed > 40: #distractor
