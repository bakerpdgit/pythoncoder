pets = ["goldfish", "gerbil", "frog", "mouse"]
correct = False
# start
while not correct:
    guess = input("Guess one of my pets: ").lower()
    for pet in pets:
        if pet == guess:
            correct = True
    if not correct:
        print("Sorry, try again...")
print("Well done!")
        if pet != guess: #distractor
# end
