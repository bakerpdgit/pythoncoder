numbers = [5, 2, 9, 1, 7]
# start
for passNumber in range(len(numbers) - 1):
    for index in range(len(numbers) - 1 - passNumber):
        if numbers[index] > numbers[index + 1]:
            temp = numbers[index]
            numbers[index] = numbers[index + 1]
            numbers[index + 1] = temp
    print("After pass " + str(passNumber + 1) + ": " + str(numbers))
            numbers[index + 1] = numbers[index] #distractor
    for index in range(len(numbers) - passNumber): #distractor
# end
